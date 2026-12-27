import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import { config } from '../config.js';
import { models } from '../models.js';
import { enqueueMail } from '../services.js';
import { initialMatrix } from './admin.routes.js';
import {
  asyncRoute, clearCookie, constantTimeEqual, csrfOrigin, hash, HttpError, issueCookie,
  newToken, otpCode, otpDigest, passwordSchema, seal, unseal, validateBody,
} from '../security.js';

export const authRouter = Router();
authRouter.use(csrfOrigin);

const emailSchema = z.string().email().max(254).transform((value) => value.trim().toLowerCase());
const challengeResponse = (id: string, email: string, now: number) => ({
  status: 'verify',
  challenge: { challengeId: id, email, expires: now + 5 * 60_000, resendAt: now + 30_000 },
});

async function consumeRate(key: string, max: number, windowMs: number): Promise<void> {
  const now = new Date();
  const bucket = await models.RateLimitBucket.findOneAndUpdate(
    { key, resetAt: { $gt: now }, count: { $lt: max } },
    { $inc: { count: 1 } },
    { returnDocument: 'after' },
  );
  if (bucket) return;
  const current = await models.RateLimitBucket.findOne({ key }).lean();
  if (current && new Date(String(current.resetAt)).getTime() > Date.now()) {
    const retryAfter = Math.max(1, Math.ceil((new Date(String(current.resetAt)).getTime() - Date.now()) / 1000));
    throw new HttpError(429, 'RATE_LIMIT', 'Too many requests. Please try again later.', retryAfter);
  }
  await models.RateLimitBucket.updateOne(
    { key },
    { $set: { count: 1, resetAt: new Date(Date.now() + windowMs) } },
    { upsert: true },
  );
}

async function createChallenge(
  purpose: string,
  email: string,
  userId: unknown,
  payload: Record<string, unknown>,
  remember = false,
  sendEmail = true,
): Promise<{ challengeId: string; code: string; expiresAt: Date }> {
  await models.OtpChallenge.updateMany(
    { email, purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } },
  );
  const challengeId = randomUUID();
  const code = otpCode();
  const now = Date.now();
  const expiresAt = new Date(now + 5 * 60_000);
  await models.OtpChallenge.create({
    challengeId,
    purpose,
    email,
    userId,
    digest: otpDigest(challengeId, purpose, email, code),
    sealedPayload: seal(JSON.stringify(payload)),
    remember,
    attempts: 0,
    expiresAt,
    resendAt: new Date(now + 30_000),
    consumedAt: null,
  });
  const templateName = purpose === 'reset' ? 'Password Reset OTP' : 'Email Verification OTP';
  const name = typeof payload.name === 'string' ? payload.name : 'there';
  if (sendEmail) {
    await enqueueMail(templateName, email, { name, code }, {
      dedupeKey: `otp:${challengeId}`,
      purpose: 'otp',
      challengeId,
      expiresAt,
    });
  }
  return { challengeId, code, expiresAt };
}

async function getSiteConfig(): Promise<Record<string, unknown>> {
  const row = await models.SiteConfig.findOne({ key: 'global' }).lean();
  return {
    links: row?.links ?? {
      Home: 'https://specxy.net', Store: 'https://store.specxy.net', Map: 'https://map.specxy.net',
      Support: 'https://support.specxy.net', Staff: 'https://staff.specxy.net', Logs: 'https://logs.specxy.net',
    },
    maintenance: row?.maintenance ?? false,
    banner: row?.banner ?? '',
    rules: row?.rules ?? '',
    faq: row?.faq ?? '',
  };
}

async function issueSession(req: Request, res: Response, user: Record<string, unknown>, remember: boolean): Promise<void> {
  const previousToken = req.cookies.specxy_session;
  if (typeof previousToken === 'string') {
    await models.Session.updateOne(
      { tokenHash: hash(previousToken), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }
  const token = newToken();
  const expiresAt = new Date(Date.now() + (remember ? config.SESSION_REMEMBER_DAYS * 86_400_000 : config.SESSION_TTL_HOURS * 3_600_000));
  const deviceId = randomUUID();
  await models.Session.create({
    userId: user._id,
    tokenHash: hash(token),
    deviceId,
    agent: String(req.get('user-agent') ?? 'Unknown device').slice(0, 120),
    expiresAt,
    revokedAt: null,
  });
  issueCookie(res, token, expiresAt);
}

authRouter.get('/me', asyncRoute(async (req, res) => {
  const token = req.cookies.specxy_session;
  if (typeof token !== 'string') return res.json(null);
  const session = await models.Session.findOne({ tokenHash: hash(token), revokedAt: null, expiresAt: { $gt: new Date() } }).lean();
  if (!session) return res.json(null);
  const user = await models.User.findOne({ _id: session.userId, status: 'Active' }).lean();
  if (!user) return res.json(null);
  const matrixRow = await models.RoleMatrix.findOne({ key: 'current' }).lean();
  const matrix = matrixRow?.matrix as Record<string, unknown> | undefined;
  const permissions = user.role === 'Owner'
    ? ((matrix?.Owner as string[] | undefined) ?? initialMatrix.Owner ?? [])
    : ((matrix?.[String(user.role)] as string[] | undefined) ?? []);
  const sessions = await models.Session.find({ userId: user._id, revokedAt: null, expiresAt: { $gt: new Date() } }).lean();
  return res.json({
    user: {
      name: user.name, username: user.username, email: user.email, role: user.role,
      twoFactor: Boolean(user.twoFactor), notifications: user.notifications !== false,
    },
    permissions,
    devices: sessions.map((item) => ({
      id: item.deviceId,
      agent: item.agent,
      created: new Date(String(item.createdAt)).toISOString(),
      current: String(item._id) === String(session._id),
    })),
    config: await getSiteConfig(),
  });
}));

authRouter.post('/login', asyncRoute(async (req, res) => {
  const body = validateBody(z.object({
    email: emailSchema,
    password: z.string().min(1).max(128),
    remember: z.boolean().default(false),
  }).strict(), req);
  const keyEmail = body.email;
  await consumeRate(`login:${keyEmail}:${req.ip}`, 20, 15 * 60_000);
  const user = await models.User.findOne({ emailKey: keyEmail });
  if (user?.lockedUntil instanceof Date && user.lockedUntil.getTime() > Date.now()) {
    const retryAfter = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
    throw new HttpError(429, 'RATE_LIMIT', 'Too many unsuccessful attempts. Try again later.', retryAfter);
  }
  const passwordHash = typeof user?.passwordHash === 'string'
    ? user.passwordHash
    : '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
  const valid = await bcrypt.compare(body.password, passwordHash);
  if (!user || !valid) {
    if (user) {
      const lockAt = new Date(Date.now() + 15 * 60_000);
      await models.User.collection.updateOne(
        { _id: new mongoose.Types.ObjectId(String(user._id)) },
        [
          { $set: { failedLoginCount: { $add: [{ $ifNull: ['$failedLoginCount', 0] }, 1] } } },
          {
            $set: {
              lockedUntil: {
                $cond: [{ $gte: ['$failedLoginCount', 5] }, lockAt, null],
              },
            },
          },
        ],
      );
      const updated = await models.User.findById(user._id).select({ failedLoginCount: 1 }).lean();
      if (Number(updated?.failedLoginCount ?? 0) >= 5) {
        throw new HttpError(429, 'RATE_LIMIT', 'Too many unsuccessful attempts. Try again later.', 900);
      }
    }
    throw new HttpError(401, 'INVALID_LOGIN', 'Email or password is incorrect.');
  }
  if (user.status === 'Rejected') return res.json({ status: 'rejected' });
  if (user.status === 'Pending') return res.json({ status: 'pending' });
  await models.User.updateOne({ _id: user._id }, { $set: { failedLoginCount: 0, lockedUntil: null } });
  if (!user.verifiedAt || user.twoFactor) {
    await models.OtpChallenge.updateMany(
      { userId: user._id, purpose: 'login', consumedAt: null },
      { $set: { consumedAt: new Date() } },
    );
    const challenge = await createChallenge('login', keyEmail, user._id, { name: user.name }, body.remember);
    return res.json(challengeResponse(challenge.challengeId, keyEmail, Date.now()));
  }
  await issueSession(req, res, user.toObject(), body.remember);
  return res.json({ status: 'active' });
}));

authRouter.post('/logout', asyncRoute(async (req, res) => {
  const token = req.cookies.specxy_session;
  if (typeof token === 'string') await models.Session.updateOne({ tokenHash: hash(token), revokedAt: null }, { $set: { revokedAt: new Date() } });
  clearCookie(res);
  return res.status(204).end();
}));

authRouter.post('/register', asyncRoute(async (req, res) => {
  const body = validateBody(z.object({
    name: z.string().trim().min(2).max(80),
    username: z.string().regex(/^[a-zA-Z0-9_]{3,16}$/),
    email: emailSchema,
    password: passwordSchema,
    invite: z.string().max(100).default(''),
  }).strict(), req);
  const usernameKey = body.username.toLowerCase();
  const duplicate = await models.User.exists({ $or: [{ emailKey: body.email }, { usernameKey }] });
  if (duplicate) throw new HttpError(409, 'CONFLICT', 'An account with those details already exists.');
  await consumeRate(`register:${body.email}:${req.ip}`, 5, 60 * 60_000);
  let inviteId: string | null = null;
  if (body.invite) {
    const invite = await models.InviteCode.findOne({
      codeHash: hash(body.invite),
      scope: 'staff',
      usesRemaining: { $gt: 0 },
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    }).lean();
    if (invite) inviteId = String(invite._id);
  }
  const passwordHash = await bcrypt.hash(body.password, 12);
  const challenge = await createChallenge('signup', body.email, null, {
    name: body.name,
    username: body.username,
    usernameKey,
    passwordHash,
    inviteId,
  });
  return res.status(200).json(challengeResponse(challenge.challengeId, body.email, Date.now()));
}));

authRouter.post('/forgot-password', asyncRoute(async (req, res) => {
  const startedAt = Date.now();
  const body = validateBody(z.object({ email: emailSchema }).strict(), req);
  await consumeRate(`forgot:${body.email}:${req.ip}`, 5, 60 * 60_000);
  const user = await models.User.findOne({ emailKey: body.email }).lean();
  const challenge = await createChallenge('reset', body.email, user?._id ?? null, {
    name: user?.name ?? 'there',
  }, false, Boolean(user));
  const remaining = 150 - (Date.now() - startedAt);
  if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
  return res.json(challengeResponse(challenge.challengeId, body.email, Date.now()));
}));

authRouter.post('/otp/resend', asyncRoute(async (req, res) => {
  const body = validateBody(z.object({ challengeId: z.string().uuid() }).strict(), req);
  await consumeRate(`resend:${body.challengeId}:${req.ip}`, 5, 60 * 60_000);
  const prior = await models.OtpChallenge.findOne({ challengeId: body.challengeId, consumedAt: null }).lean();
  if (!prior || new Date(String(prior.expiresAt)).getTime() <= Date.now()) {
    throw new HttpError(410, 'EXPIRED', 'This verification challenge has expired.');
  }
  const wait = Math.ceil((new Date(String(prior.resendAt)).getTime() - Date.now()) / 1000);
  if (wait > 0) throw new HttpError(429, 'RATE_LIMIT', 'Please wait before requesting another code.', wait);
  const email = String(prior.email);
  await consumeRate(`resend-email:${email}:${req.ip}`, 5, 60 * 60_000);
  const previous = await models.OtpChallenge.findOneAndUpdate(
    { _id: prior._id, consumedAt: null, resendAt: { $lte: new Date() } },
    { $set: { consumedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!previous) throw new HttpError(409, 'CONFLICT', 'This challenge was already replaced.');
  const payload = JSON.parse(unseal(String(prior.sealedPayload))) as Record<string, unknown>;
  const replacement = await createChallenge(String(prior.purpose), email, prior.userId ?? null, payload, Boolean(prior.remember));
  return res.json(challengeResponse(replacement.challengeId, email, Date.now()).challenge);
}));

authRouter.post('/otp/verify', asyncRoute(async (req, res) => {
  const body = validateBody(z.object({
    challengeId: z.string().uuid(),
    code: z.string().regex(/^\d{6}$/),
  }).strict(), req);
  await consumeRate(`verify:${body.challengeId}:${req.ip}`, 10, 15 * 60_000);
  const challenge = await models.OtpChallenge.findOneAndUpdate(
    { challengeId: body.challengeId, consumedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  );
  if (!challenge) {
    const old = await models.OtpChallenge.findOne({ challengeId: body.challengeId }).lean();
    if (!old || new Date(String(old.expiresAt)).getTime() <= Date.now()) {
      throw new HttpError(410, 'EXPIRED', 'This verification challenge has expired.');
    }
    throw new HttpError(401, 'INVALID_OTP', 'The verification code is incorrect or has already been used.');
  }
  await consumeRate(`verify-email:${String(challenge.email)}:${req.ip}`, 10, 15 * 60_000);
  const actual = otpDigest(String(challenge.challengeId), String(challenge.purpose), String(challenge.email), body.code);
  if (!constantTimeEqual(String(challenge.digest), actual)) {
    if (Number(challenge.attempts) >= 5) await models.OtpChallenge.updateOne({ _id: challenge._id }, { $set: { consumedAt: new Date() } });
    throw new HttpError(401, 'INVALID_OTP', 'The verification code is incorrect.');
  }
  const consumed = await models.OtpChallenge.findOneAndUpdate(
    { _id: challenge._id, consumedAt: null, digest: actual },
    { $set: { consumedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!consumed) throw new HttpError(410, 'EXPIRED', 'This verification code has already been used.');
  const payload = JSON.parse(unseal(String(consumed.sealedPayload))) as Record<string, unknown>;
  if (consumed.purpose === 'signup') {
    const invited = typeof payload.inviteId === 'string'
      ? await models.InviteCode.findOneAndUpdate(
        { _id: payload.inviteId, scope: 'staff', usesRemaining: { $gt: 0 }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
        { $inc: { usesRemaining: -1 } },
        { returnDocument: 'after' },
      )
      : null;
    const user = await models.User.create({
      name: payload.name,
      username: payload.username,
      usernameKey: payload.usernameKey,
      email: consumed.email,
      emailKey: consumed.email,
      passwordHash: payload.passwordHash,
      role: invited ? 'Helper' : 'Helper',
      status: invited ? 'Active' : 'Pending',
      verifiedAt: new Date(),
      twoFactor: false,
      notifications: true,
      failedLoginCount: 0,
    });
    if (invited) {
      await enqueueMail('Welcome', String(user.email), { name: String(user.name) }, { dedupeKey: `welcome:${String(user._id)}` });
      await issueSession(req, res, user.toObject(), Boolean(consumed.remember));
      return res.json({ status: 'active' });
    }
    await models.Approval.create({
      userId: user._id,
      email: user.email,
      name: user.name,
      username: user.username,
      verified: user.verifiedAt,
      status: 'Pending',
      role: 'Helper',
      reason: '',
    });
    return res.json({ status: 'pending' });
  }
  if (consumed.purpose === 'login') {
    const user = await models.User.findOne({ _id: consumed.userId, status: 'Active' });
    if (!user) return res.json({ status: 'pending' });
    if (!user.verifiedAt) await models.User.updateOne({ _id: user._id }, { $set: { verifiedAt: new Date() } });
    await issueSession(req, res, user.toObject(), Boolean(consumed.remember));
    return res.json({ status: 'active' });
  }
  const user = await models.User.findOne({ _id: consumed.userId, emailKey: consumed.email, status: { $ne: 'Rejected' } }).lean();
  if (!user) return res.json({ status: 'pending' });
  const resetToken = newToken();
  const expiresAt = new Date(Date.now() + 5 * 60_000);
  await models.ResetGrant.create({ userId: user._id, tokenHash: hash(resetToken), expiresAt, consumedAt: null });
  return res.json({ status: 'reset', resetToken });
}));

authRouter.post('/reset-password', asyncRoute(async (req, res) => {
  const body = validateBody(z.object({ resetToken: z.string().min(32).max(128), password: passwordSchema }).strict(), req);
  const grant = await models.ResetGrant.findOneAndUpdate(
    { tokenHash: hash(body.resetToken), consumedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { consumedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!grant) throw new HttpError(410, 'EXPIRED', 'This password reset link has expired or was already used.');
  const passwordHash = await bcrypt.hash(body.password, 12);
  await models.User.updateOne({ _id: grant.userId }, { $set: { passwordHash, failedLoginCount: 0, lockedUntil: null } });
  await models.Session.updateMany({ userId: grant.userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await models.ResetGrant.updateMany({ userId: grant.userId, _id: { $ne: grant._id }, consumedAt: null }, { $set: { consumedAt: new Date() } });
  const user = await models.User.findById(grant.userId).lean();
  if (typeof user?.email === 'string') {
    await enqueueMail('Password Changed', user.email, {
      name: typeof user.name === 'string' ? user.name : 'there',
      message: 'Your password was changed. If you did not make this change, contact support@specxy.net immediately.',
    }, {
      dedupeKey: `password-reset:${String(grant._id)}`,
      subjectOverride: 'Your SpecxyMC password was changed',
      bodyOverride: 'Hi {{name}},\n\n{{message}}',
    });
  }
  return res.status(204).end();
}));

