import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { models } from '../src/models.js';
import { initialMatrix } from '../src/routes/admin.routes.js';
import { hash, newToken, otpDigest, seal, unseal, htmlEscape } from '../src/security.js';

const requested = { 'X-Requested-With': 'SpecxyAdmin' };
const ownerPassword = 'SafeOwnerPass9';

async function createUser(role = 'Owner', email = 'owner@specxy.test') {
  const passwordHash = await bcrypt.hash(ownerPassword, 4);
  const user = await models.User.create({
    name: 'Specxy Owner',
    username: email.split('@')[0],
    usernameKey: email.split('@')[0],
    email,
    emailKey: email,
    passwordHash,
    role,
    status: 'Active',
    verifiedAt: new Date(),
    twoFactor: false,
    notifications: true,
    failedLoginCount: 0,
  });
  const token = newToken();
  const deviceId = newToken(12);
  await models.Session.create({
    userId: user._id,
    tokenHash: hash(token),
    deviceId,
    agent: 'Vitest',
    expiresAt: new Date(Date.now() + 60 * 60_000),
    revokedAt: null,
  });
  return { user, token, deviceId, cookie: `specxy_session=${token}` };
}

async function otpFor(challengeId: string): Promise<string> {
  const outbox = await models.EmailOutbox.findOne({ challengeId }).lean();
  if (!outbox) throw new Error('Test challenge email is missing.');
  const payload = JSON.parse(unseal(String(outbox.sealedPayload))) as { variables?: { code?: string } };
  if (!payload.variables?.code) throw new Error('Test challenge code is missing.');
  return payload.variables.code;
}

async function verifyChallenge(challengeId: string) {
  return request(app).post('/api/auth/otp/verify').set(requested).send({
    challengeId,
    code: await otpFor(challengeId),
  });
}

describe('central API contract and security', () => {
  beforeEach(async () => {
    await Promise.all(Object.values(models).map((model) => model.deleteMany({})));
    await models.RoleMatrix.create({ key: 'current', matrix: initialMatrix });
  });

  afterEach(async () => {
    await Promise.all(Object.values(models).map((model) => model.deleteMany({})));
  });

  it('reports database health and enforces CORS plus the mutation header', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.database).toBe('up');

    const owner = await createUser();
    const denied = await request(app).put('/api/admin/roles').set('Cookie', owner.cookie).send(initialMatrix);
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe('FORBIDDEN');

    const preflight = await request(app)
      .options('/api/auth/me')
      .set('Origin', 'https://admin.specxy.net')
      .set('Access-Control-Request-Method', 'POST');
    expect(preflight.headers['access-control-allow-origin']).toBe('https://admin.specxy.net');
    const forbiddenOrigin = await request(app).get('/api/auth/me').set('Origin', 'https://attacker.example');
    expect(forbiddenOrigin.status).toBe(403);
  });

  it('logs in, exposes a non-secret device id, and locks after five bad passwords', async () => {
    const owner = await createUser();
    const login = await request(app).post('/api/auth/login').set(requested).send({
      email: owner.user.email,
      password: ownerPassword,
      remember: true,
    });
    expect(login.status).toBe(200);
    expect(login.body).toEqual({ status: 'active' });
    expect(login.headers['set-cookie']?.[0] ?? '').toContain('HttpOnly');
    expect(login.headers['set-cookie']?.[0] ?? '').toContain('SameSite=Lax');

    const me = await request(app).get('/api/auth/me').set('Cookie', owner.cookie);
    expect(me.status).toBe(200);
    expect(me.body.devices[0].id).toBe(owner.deviceId);
    expect(JSON.stringify(me.body)).not.toContain(owner.token);

    await models.User.updateOne({ _id: owner.user._id }, { $set: { failedLoginCount: 0, lockedUntil: null } });
    let response;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      response = await request(app).post('/api/auth/login').set(requested).send({
        email: owner.user.email,
        password: 'DefinitelyWrong1',
      });
    }
    expect(response?.status).toBe(429);
    expect(response?.body.code).toBe('RATE_LIMIT');
    expect(response?.headers['retry-after']).toBeTruthy();
  });

  it('verifies signups, consumes a scoped invite, and returns no demo code', async () => {
    const pending = await request(app).post('/api/auth/register').set(requested).send({
      name: 'Pending Person',
      username: 'PendingOne',
      email: 'pending@specxy.test',
      password: 'SecurePassword9',
      invite: '',
    });
    expect(pending.status).toBe(200);
    expect(pending.body.status).toBe('verify');
    expect(pending.body.demoCode).toBeUndefined();
    const pendingVerified = await verifyChallenge(String(pending.body.challenge.challengeId));
    expect(pendingVerified.body.status).toBe('pending');
    expect(await models.Approval.countDocuments({ email: 'pending@specxy.test', status: 'Pending' })).toBe(1);

    await models.InviteCode.create({
      codeHash: hash('ONE-STAFF-INVITE'),
      scope: 'staff',
      usesRemaining: 1,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const invited = await request(app).post('/api/auth/register').set(requested).send({
      name: 'Invited Person',
      username: 'InvitedOne',
      email: 'invited@specxy.test',
      password: 'SecurePassword9',
      invite: 'ONE-STAFF-INVITE',
    });
    const verified = await verifyChallenge(String(invited.body.challenge.challengeId));
    expect(verified.body.status).toBe('active');
    expect(verified.headers['set-cookie']?.[0] ?? '').toContain('specxy_session=');
    expect(await models.InviteCode.findOne({ codeHash: hash('ONE-STAFF-INVITE') }).then((row) => row?.usesRemaining)).toBe(0);
  });

  it('keeps forgot-password responses uniform and consumes reset grants once', async () => {
    const unknown = await request(app).post('/api/auth/forgot-password').set(requested).send({ email: 'unknown@specxy.test' });
    expect(unknown.body.status).toBe('verify');
    expect(unknown.body.demoCode).toBeUndefined();

    const owner = await createUser();
    const grantChallenge = await models.OtpChallenge.create({
      challengeId: randomUUID(),
      purpose: 'reset',
      userId: owner.user._id,
      email: owner.user.email,
      digest: '',
      sealedPayload: seal(JSON.stringify({ name: owner.user.name, code: '123456' })),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      resendAt: new Date(Date.now() + 30_000),
      consumedAt: null,
    });
    grantChallenge.digest = otpDigest(String(grantChallenge.challengeId), 'reset', String(owner.user.email), '123456');
    await grantChallenge.save();
    const reset = await request(app).post('/api/auth/otp/verify').set(requested).send({
      challengeId: grantChallenge.challengeId,
      code: '123456',
    });
    expect(reset.body.status).toBe('reset');
    expect(reset.body.resetToken).toBeTruthy();
    const changed = await request(app).post('/api/auth/reset-password').set(requested).send({
      resetToken: reset.body.resetToken,
      password: 'ChangedPassword8',
    });
    expect(changed.status).toBe(204);
    expect(await models.Session.countDocuments({ userId: owner.user._id, revokedAt: null })).toBe(0);
    const replay = await request(app).post('/api/auth/reset-password').set(requested).send({
      resetToken: reset.body.resetToken,
      password: 'ChangedPassword8',
    });
    expect(replay.status).toBe(410);
    expect(replay.body.code).toBe('EXPIRED');
  });

  it('enforces owner-only roles and parent read dependencies on the server', async () => {
    const owner = await createUser();
    const helper = await createUser('Helper', 'helper@specxy.test');
    expect((await request(app).get('/api/admin/orders').set('Cookie', helper.cookie)).status).toBe(403);

    const immutable = structuredClone(initialMatrix);
    immutable.Owner = (immutable.Owner ?? []).filter((permission) => permission !== 'roles');
    const deniedOwner = await request(app).put('/api/admin/roles').set('Cookie', owner.cookie).set(requested).send(immutable);
    expect(deniedOwner.status).toBe(400);

    const invalidParent = structuredClone(initialMatrix);
    invalidParent.Admin = (invalidParent.Admin ?? []).filter((permission) => permission !== 'store');
    const deniedParent = await request(app).put('/api/admin/roles').set('Cookie', owner.cookie).set(requested).send(invalidParent);
    expect(deniedParent.status).toBe(400);
    expect(deniedParent.body.code).toBe('INVALID');
  });

  it('returns null dashboard fields without permissions and keeps the full 14-day series', async () => {
    const dev = await createUser('Dev', 'dashboard@specxy.test');
    const dashboard = await request(app).get('/api/admin/dashboard').set('Cookie', dev.cookie);
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.revenue).toBeNull();
    expect(dashboard.body.tickets).toBeNull();
    expect(dashboard.body.appeals).toBeNull();
    expect(dashboard.body.approvals).toBeNull();
    expect(dashboard.body.series).toHaveLength(14);
    expect(dashboard.body.series.every((point: { revenue: number | null }) => point.revenue === null)).toBe(true);
    expect(dashboard.body.activity).toEqual([]);
  });

  it('guards duplicate bans and revokes an appealed ban with an unban command', async () => {
    const owner = await createUser();
    const realm = await models.Realm.create({
      name: 'Earth', version: '1.21.4', capacity: 100, players: 1, status: 'Online',
    });
    const player = await models.Player.create({
      uuid: randomUUID(), username: 'BanTarget', usernameKey: 'bantarget', realm: 'Earth',
      online: true, lastSeen: new Date(),
    });
    const punishment = await request(app).post(`/api/admin/players/${String(player.uuid)}/punishments`)
      .set('Cookie', owner.cookie).set(requested)
      .send({ action: 'Temp Ban', hours: 2, reason: 'Rule violation' });
    expect(punishment.status).toBe(204);

    const duplicate = await request(app).post(`/api/admin/players/${String(player.uuid)}/punishments`)
      .set('Cookie', owner.cookie).set(requested)
      .send({ action: 'Perm Ban', hours: 0, reason: 'Repeated violation' });
    expect(duplicate.status).toBe(409);

    const activePunishment = await models.Punishment.findOne({ playerId: player.uuid, status: 'Active' });
    if (!activePunishment) throw new Error('Expected the active ban to exist.');
    activePunishment.realmId = realm._id;
    await activePunishment.save();
    const appeal = await models.Appeal.create({
      username: player.username, email: 'player@specxy.test', punishmentId: activePunishment._id,
      context: 'Ban appeal', statement: 'Please review', evidence: '', status: 'Pending',
    });
    const reviewed = await request(app).post(`/api/admin/appeals/${String(appeal._id)}/review`)
      .set('Cookie', owner.cookie).set(requested).send({ status: 'Approved', reply: 'Approved.' });
    expect(reviewed.status).toBe(204);
    expect((await models.Punishment.findById(activePunishment._id))?.status).toBe('Revoked');
    expect(await models.BridgeCommand.countDocuments({ realmId: realm._id, kind: 'unban' })).toBe(1);
    expect(await models.EmailOutbox.countDocuments({ templateName: 'Appeal Decision' })).toBe(1);
    const replay = await request(app).post(`/api/admin/appeals/${String(appeal._id)}/review`)
      .set('Cookie', owner.cookie).set(requested).send({ status: 'Denied', reply: 'Closed.' });
    expect(replay.status).toBe(409);
  });

  it('rejects manager escalation and unsafe or incomplete email templates', async () => {
    const manager = await createUser('Manager', 'manager@specxy.test');
    const applicant = await createUser('Helper', 'applicant@specxy.test');
    const approval = await models.Approval.create({
      userId: applicant.user._id, email: applicant.user.email, name: applicant.user.name,
      username: applicant.user.username, status: 'Pending', role: 'Helper',
    });
    const escalation = await request(app).post(`/api/admin/approvals/${String(approval._id)}/decision`)
      .set('Cookie', manager.cookie).set(requested).send({ status: 'Approved', role: 'Owner' });
    expect(escalation.status).toBe(403);
    const noReason = await request(app).post(`/api/admin/approvals/${String(approval._id)}/decision`)
      .set('Cookie', manager.cookie).set(requested).send({ status: 'Rejected' });
    expect(noReason.status).toBe(400);

    const otpTemplate = await request(app).put(`/api/admin/templates/${encodeURIComponent('Email Verification OTP')}`)
      .set('Cookie', manager.cookie).set(requested)
      .send({ subject: 'Verify', body: 'Hello {{name}}.' });
    expect(otpTemplate.status).toBe(400);
    const injectedSubject = await request(app).put(`/api/admin/templates/${encodeURIComponent('Welcome')}`)
      .set('Cookie', manager.cookie).set(requested)
      .send({ subject: 'Welcome\r\nBcc: attacker@example.test', body: 'Hello {{name}}.' });
    expect(injectedSubject.status).toBe(400);
  });

  it('revokes only another owned session and rejects current or foreign devices', async () => {
    const owner = await createUser();
    const otherToken = newToken();
    const otherDevice = newToken(12);
    await models.Session.create({
      userId: owner.user._id, tokenHash: hash(otherToken), deviceId: otherDevice,
      agent: 'Other device', expiresAt: new Date(Date.now() + 60_000), revokedAt: null,
    });
    const foreign = await createUser('Mod', 'mod@specxy.test');
    const current = await request(app).delete(`/api/admin/sessions/${owner.deviceId}`).set('Cookie', owner.cookie).set(requested);
    expect(current.status).toBe(400);
    const removed = await request(app).delete(`/api/admin/sessions/${otherDevice}`).set('Cookie', owner.cookie).set(requested);
    expect(removed.status).toBe(204);
    const notOwned = await request(app).delete(`/api/admin/sessions/${foreign.deviceId}`).set('Cookie', owner.cookie).set(requested);
    expect(notOwned.status).toBe(404);
  });

  it('validates store money/commands and keeps internal ticket notes out of the outbox', async () => {
    const owner = await createUser();
    const product = await request(app).post('/api/admin/products').set('Cookie', owner.cookie).set(requested).send({
      title: 'VIP', category: 'Ranks', price: 99.95, discount: 10,
      commands: 'rewards grant {player} vip', perks: 'Flight', active: true,
    });
    expect(product.status).toBe(201);
    expect(product.body.price).toBe(99.95);
    const unsafe = await request(app).post('/api/admin/products').set('Cookie', owner.cookie).set(requested).send({
      title: 'Unsafe', category: 'Ranks', price: 1, discount: 0,
      commands: 'op {player}', perks: '', active: true,
    });
    expect(unsafe.status).toBe(400);

    const coupon = await request(app).post('/api/admin/coupons').set('Cookie', owner.cookie).set(requested).send({
      code: 'FLAT10', kind: 'Flat', discount: 10.25, minimum: 20,
      expiry: '2027-01-01', limit: 10, active: true,
    });
    expect(coupon.status).toBe(201);
    expect(coupon.body).toMatchObject({ kind: 'Flat', discount: 10.25, minimum: 20, used: 0 });
    const badCoupon = await request(app).post('/api/admin/coupons').set('Cookie', owner.cookie).set(requested).send({
      code: 'BIGPERCENT', kind: 'Percent', discount: 101, minimum: 0,
      expiry: '2027-01-01', limit: 10, active: true,
    });
    expect(badCoupon.status).toBe(400);

    const ticket = await models.Ticket.create({
      username: 'Tester', email: 'tester@specxy.test', subject: 'Help', category: 'Store',
      priority: 'Normal', status: 'Open', assignee: 'Unassigned', messages: [],
    });
    const ticketId = String(ticket._id);
    await request(app).post(`/api/admin/tickets/${ticketId}/messages`).set('Cookie', owner.cookie).set(requested)
      .send({ body: 'private internal note', internal: true }).expect(204);
    expect(await models.EmailOutbox.countDocuments({})).toBe(0);
    await request(app).post(`/api/admin/tickets/${ticketId}/messages`).set('Cookie', owner.cookie).set(requested)
      .send({ body: 'public response', internal: false }).expect(204);
    expect(await models.EmailOutbox.countDocuments({ templateName: 'Ticket Reply' })).toBe(1);
  });

  it('refreshes bridge realm presence, leases commands, and records acknowledgements', async () => {
    const realmToken = newToken();
    const realm = await models.Realm.create({
      name: 'Earth', version: '1.21.4', capacity: 100, players: 0, status: 'Online',
      bridgeTokenHash: hash(realmToken),
    });
    const playerUuid = '46d666ef-56ea-45ee-b331-eac10baa2b85';
    const heartbeat = await request(app).post('/api/bridge/v1/heartbeat')
      .set('Authorization', `Bearer ${realmToken}`)
      .send({
        version: '1.21.4',
        players: [{ uuid: playerUuid, username: 'Aster', edition: 'Java' }],
        playerCount: 1, capacity: 100, tps: 19.9, cpu: 20, ram: 50, uptime: '1d 2h', status: 'Online',
      });
    expect(heartbeat.status).toBe(204);
    expect((await models.Player.findOne({ uuid: playerUuid }).lean())?.online).toBe(true);

    const order = await models.Order.create({
      username: 'Aster', product: 'VIP', totalPaise: 1000, created: new Date(),
      payment: 'Verified', paymentId: 'pay_test', delivery: 'Waiting', refund: 'None', deliveries: 1,
    });
    const command = await models.BridgeCommand.create({
      realmId: realm._id, orderId: order._id, kind: 'grant',
      args: { username: 'Aster', commands: ['rewards grant {player} vip'] }, status: 'Pending', attempts: 0,
    });
    const commandId = String(command._id);
    const poll = await request(app).post('/api/bridge/v1/commands/poll')
      .set('Authorization', `Bearer ${realmToken}`).send({ limit: 10 });
    expect(poll.body[0].id).toBe(commandId);
    const ack = await request(app).post(`/api/bridge/v1/commands/${commandId}/ack`)
      .set('Authorization', `Bearer ${realmToken}`).send({ status: 'Executed', result: 'ok' });
    expect(ack.status).toBe(204);
    expect((await models.Order.findById(order._id).lean())?.delivery).toBe('Delivered');
    expect(await models.AuditLog.countDocuments({ channel: 'Server events' })).toBeGreaterThan(0);
  });

  it('expires OTPs, enforces resend cooldown, and renders template variables as escaped text', async () => {
    const registered = await request(app).post('/api/auth/register').set(requested).send({
      name: 'Expiry Case', username: 'ExpiryUser', email: 'expiry@specxy.test',
      password: 'SecurePassword9', invite: '',
    });
    const challengeId = registered.body.challenge.challengeId as string;
    const cooldown = await request(app).post('/api/auth/otp/resend').set(requested).send({ challengeId });
    expect(cooldown.status).toBe(429);
    await models.OtpChallenge.updateOne({ challengeId }, { $set: { expiresAt: new Date(Date.now() - 1) } });
    const expired = await request(app).post('/api/auth/otp/verify').set(requested).send({ challengeId, code: await otpFor(challengeId) });
    expect(expired.status).toBe(410);
    expect(htmlEscape('<script>&"')).toBe('&lt;script&gt;&amp;&quot;');
  });

  it('stores no plaintext reset grant, cookie, or password in audit metadata', async () => {
    const owner = await createUser();
    const grant = newToken();
    await models.ResetGrant.create({
      userId: owner.user._id, tokenHash: hash(grant), expiresAt: new Date(Date.now() + 60_000), consumedAt: null,
    });
    const logs = await models.AuditLog.find({}).lean();
    expect(JSON.stringify(logs)).not.toContain(grant);
    expect(JSON.stringify(logs)).not.toContain(ownerPassword);
    expect(JSON.stringify(logs)).not.toContain(owner.token);
    expect(mongoose.connection.readyState).toBe(1);
  });

  it('sends a password-changed email (not Account Approved) after reset and gives Owner fallback permissions', async () => {
    const owner = await createUser();
    await models.RoleMatrix.deleteMany({});
    const me = await request(app).get('/api/auth/me').set('Cookie', owner.cookie);
    expect(me.status).toBe(200);
    expect(me.body.permissions).toEqual(initialMatrix.Owner);

    const resetToken = newToken();
    await models.ResetGrant.create({
      userId: owner.user._id, tokenHash: hash(resetToken), expiresAt: new Date(Date.now() + 60_000), consumedAt: null,
    });
    const resetRes = await request(app).post('/api/auth/reset-password').set(requested).send({
      resetToken, password: 'NewStrongPassword9',
    });
    expect(resetRes.status).toBe(204);
    const mail = await models.EmailOutbox.findOne({ templateName: 'Password Changed' }).lean();
    expect(mail).toBeTruthy();
    const payload = JSON.parse(unseal(String(mail?.sealedPayload))) as { subjectOverride?: string; bodyOverride?: string };
    expect(payload.subjectOverride).toContain('password was changed');
    expect(payload.bodyOverride).toContain('{{message}}');
  });

  it('maps punishment created dates, logs unbans as Logged, and maps nested staff contribution ids', async () => {
    const owner = await createUser();
    const player = await models.Player.create({
      uuid: randomUUID(), username: 'UnbanMe', usernameKey: 'unbanme', realm: 'Earth',
      online: true, lastSeen: new Date(),
    });
    await request(app).post(`/api/admin/players/${String(player.uuid)}/punishments`)
      .set('Cookie', owner.cookie).set(requested)
      .send({ action: 'Perm Ban', hours: 0, reason: 'Test ban' }).expect(204);
    await request(app).post(`/api/admin/players/${String(player.uuid)}/punishments`)
      .set('Cookie', owner.cookie).set(requested)
      .send({ action: 'Unban', hours: 0, reason: 'Appeal accepted' }).expect(204);

    const list = await request(app).get('/api/admin/punishments').set('Cookie', owner.cookie);
    expect(list.status).toBe(200);
    const unbanRow = list.body.find((r: { action: string }) => r.action === 'Unban');
    expect(unbanRow.status).toBe('Logged');
    expect(typeof unbanRow.created).toBe('string');
    const detail = await request(app).get(`/api/admin/players/${String(player.uuid)}`).set('Cookie', owner.cookie);
    expect(detail.status).toBe(200);
    expect(typeof detail.body.history[0].created).toBe('string');

    const staffRes = await request(app).post('/api/admin/staff').set('Cookie', owner.cookie).set(requested).send({
      name: 'Ada Roy', username: 'AdaRoy', role: 'Builder', joined: '2026-01-10', bio: 'Builds', socials: '', active: true,
    });
    expect(staffRes.status).toBe(201);
    const contribRes = await request(app).post(`/api/admin/staff/${String(staffRes.body.id)}/contributions`)
      .set('Cookie', owner.cookie).set(requested).send({ category: 'Builds', description: 'Spawn', date: '2026-02-01' });
    expect(contribRes.status).toBe(201);
    const staffList = await request(app).get('/api/admin/staff').set('Cookie', owner.cookie);
    expect(staffList.body[0].contributions[0].id).toBe(contribRes.body.id);
    expect(staffList.body[0].contributions[0]._id).toBeUndefined();
  });

  it('serves dashboard without players permission, counts only Open tickets, and sums monthly revenue', async () => {
    const owner = await createUser();
    const customMatrix = structuredClone(initialMatrix);
    customMatrix.Helper = ['support', 'servers'];
    await models.RoleMatrix.updateOne({ key: 'current' }, { $set: { matrix: customMatrix } });
    const helper = await createUser('Helper', 'limited@specxy.test');

    await models.Ticket.create([
      { username: 'A', email: 'a@specxy.test', subject: 'Open 1', category: 'Store', priority: 'High', status: 'Open', assignee: 'Unassigned', messages: [] },
      { username: 'B', email: 'b@specxy.test', subject: 'Closed 1', category: 'Store', priority: 'Low', status: 'Closed', assignee: 'Unassigned', messages: [] },
      { username: 'C', email: 'c@specxy.test', subject: 'Waiting 1', category: 'Store', priority: 'Low', status: 'Waiting', assignee: 'Unassigned', messages: [] },
    ]);
    const helperDash = await request(app).get('/api/admin/dashboard').set('Cookie', helper.cookie);
    expect(helperDash.status).toBe(200);
    expect(helperDash.body.tickets).toBe(1);
    expect(helperDash.body.revenue).toBeNull();

    const now = new Date();
    const twentyDaysAgoInSameMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    await models.Order.create([
      { username: 'A', product: 'VIP', totalPaise: 50000, created: twentyDaysAgoInSameMonth, payment: 'Verified', paymentId: 'pay_m1', delivery: 'Delivered', refund: 'None', deliveries: 1 },
      { username: 'B', product: 'VIP', totalPaise: 25000, created: now, payment: 'Verified', paymentId: 'pay_m2', delivery: 'Delivered', refund: 'Refunded', deliveries: 1 },
    ]);
    const ownerDash = await request(app).get('/api/admin/dashboard').set('Cookie', owner.cookie);
    expect(ownerDash.body.revenue).toBe(500);
  });

  it('marks disconnected players Offline on heartbeat and recovers stale redeliver/maintenance leases', async () => {
    const owner = await createUser();
    const realmToken = newToken();
    const realm = await models.Realm.create({
      name: 'Survival', version: '1.21.4', capacity: 100, players: 1, status: 'Online',
      bridgeTokenHash: hash(realmToken),
      maintenanceOp: 'stale-op',
      maintenanceOpAt: new Date(Date.now() - 10 * 60_000),
    });
    const playerUuid = randomUUID();
    await models.Player.create({
      uuid: playerUuid, username: 'LeavesSoon', usernameKey: 'leavessoon',
      realm: 'Survival', online: true, lastSeen: new Date(),
    });
    await request(app).post('/api/bridge/v1/heartbeat')
      .set('Authorization', `Bearer ${realmToken}`)
      .send({ version: '1.21.4', players: [], playerCount: 0, capacity: 100, tps: 20, cpu: 10, ram: 30, uptime: '1h', status: 'Online' })
      .expect(204);
    const offlinePlayer = await models.Player.findOne({ uuid: playerUuid }).lean();
    expect(offlinePlayer?.online).toBe(false);
    expect(offlinePlayer?.realm).toBe('Offline');

    await request(app).post(`/api/admin/servers/${String(realm._id)}/maintenance`)
      .set('Cookie', owner.cookie).set(requested).send({ message: 'Restart' }).expect(204);

    const product = await models.Product.create({
      title: 'Renamed Rank', category: 'Ranks', pricePaise: 10000, discount: 0,
      commands: 'rewards grant {player} rank', perks: 'Perks', active: true,
    });
    const order = await models.Order.create({
      username: 'LeavesSoon', product: 'Old Title', productId: product._id, realmId: realm._id,
      totalPaise: 10000, created: new Date(), payment: 'Verified', paymentId: 'pay_stale',
      delivery: 'Failed', refund: 'None', deliveries: 1,
      deliveryLease: 'stale-lease', deliveryLeaseAt: new Date(Date.now() - 10 * 60_000),
    });
    await request(app).post(`/api/admin/orders/${String(order._id)}/redeliver`)
      .set('Cookie', owner.cookie).set(requested).expect(204);

    // Verify RealmForm payload without status field succeeds cleanly.
    const createdRealm = await request(app).post('/api/admin/servers')
      .set('Cookie', owner.cookie).set(requested)
      .send({ name: 'Skyblock', version: '1.21.4', capacity: 250 });
    expect(createdRealm.status).toBe(201);
    expect(createdRealm.body.status).toBe('Offline');
  });
});
