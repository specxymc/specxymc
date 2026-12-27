import { Router, type Request } from 'express';
import bcrypt from 'bcryptjs';
import mongoose, { type Model } from 'mongoose';
import { z } from 'zod';
import Razorpay from 'razorpay';
import { config } from '../config.js';
import { models } from '../models.js';
import { audit, DEFAULT_TEMPLATES, enqueueMail } from '../services.js';
import {
  asyncRoute, authenticate, clearCookie, csrfOrigin, HttpError, idSchema,
  newToken, passwordSchema, requirePermission, validateBody, validateParams,
} from '../security.js';

export const adminRouter = Router();
adminRouter.use(authenticate, csrfOrigin);

const categories = ['Ranks', 'Crates', 'Keys', 'Cosmetics', 'Bundles', 'Special Offers'] as const;
const roles = ['Owner', 'Manager', 'Admin', 'Dev', 'Sr. Mod', 'Mod', 'Helper'] as const;
const actions = ['Warn', 'Mute', 'Kick', 'Temp Ban', 'Perm Ban', 'Unban'] as const;
const permissionKeys = [
  'players', 'moderate', 'store', 'catalog', 'payments', 'support', 'reply', 'appeals',
  'staff', 'directory', 'approvals', 'content', 'publish', 'roles', 'logs', 'servers',
  'operate', 'config',
] as const;

const fullOwner = [...permissionKeys];
const initialMatrix: Record<string, string[]> = {
  Owner: fullOwner,
  Manager: fullOwner.filter((permission) => permission !== 'roles'),
  Admin: ['players', 'support', 'reply', 'staff', 'servers', 'moderate', 'logs', 'store', 'catalog', 'appeals', 'content', 'publish', 'operate'],
  Dev: ['servers', 'operate', 'logs', 'players', 'staff', 'content'],
  'Sr. Mod': ['players', 'support', 'reply', 'staff', 'servers', 'moderate', 'appeals', 'logs'],
  Mod: ['players', 'support', 'reply', 'staff', 'servers', 'moderate'],
  Helper: ['players', 'support', 'reply', 'staff', 'servers'],
};

function actorOf(req: Request) {
  if (!req.actor) throw new HttpError(401, 'SESSION_EXPIRED', 'Your session has expired.');
  return req.actor;
}

function publicRow(row: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!row) return null;
  const result = { ...row };
  delete result._id;
  delete result.__v;
  delete result.bridgeTokenHash;
  delete result.maintenanceOp;
  delete result.maintenanceOpAt;
  delete result.deliveryLease;
  delete result.deliveryLeaseAt;
  delete result.passwordHash;
  delete result.tokenHash;
  delete result.sealedPayload;
  delete result.digest;
  delete result.codeHash;
  delete result.userId;
  if (Array.isArray(result.contributions)) {
    result.contributions = result.contributions.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const contribution = { ...(item as Record<string, unknown>) };
      if (contribution._id !== undefined) {
        contribution.id = String(contribution._id);
        delete contribution._id;
      }
      return contribution;
    });
  }
  result.id = String(row._id);
  return result;
}

function playerRow(row: Record<string, unknown>): Record<string, unknown> {
  const result = publicRow(row) ?? {};
  result.id = String(row.uuid);
  return result;
}

function eventRow(row: Record<string, unknown>): Record<string, unknown> {
  const result = publicRow(row) ?? {};
  const created = row.createdAt;
  result.created = created instanceof Date ? created.toISOString() : new Date(String(created)).toISOString();
  delete result.createdAt;
  return result;
}

function moneyRow(row: Record<string, unknown> | null): Record<string, unknown> | null {
  const result = publicRow(row);
  if (!result) return null;
  if (typeof result.pricePaise === 'number') {
    result.price = result.pricePaise / 100;
    delete result.pricePaise;
  }
  if (typeof result.totalPaise === 'number') {
    result.total = result.totalPaise / 100;
    delete result.totalPaise;
  }
  if (result.created instanceof Date) result.created = result.created.toISOString();
  return result;
}

function resourceRow(path: string, row: Record<string, unknown> | null): Record<string, unknown> | null {
  const result = moneyRow(row);
  if (!result || path !== '/coupons') return result;
  if (result.kind === 'Flat' && typeof result.discountPaise === 'number') {
    result.discount = result.discountPaise / 100;
  }
  if (typeof result.minimumPaise === 'number') result.minimum = result.minimumPaise / 100;
  delete result.discountPaise;
  delete result.minimumPaise;
  return result;
}

function routeId(req: Request): string {
  return validateParams(z.object({ id: idSchema }).strict(), req).id;
}

function toObjectId(value: string): mongoose.Types.ObjectId {
  if (!mongoose.isValidObjectId(value)) throw new HttpError(404, 'NOT_FOUND', 'The requested resource was not found.');
  return new mongoose.Types.ObjectId(value);
}

async function writeAudit(req: Request, action: string, target: string, metadata: string): Promise<void> {
  const actor = actorOf(req);
  await audit({ channel: 'Admin audit', actor: actor.name, role: actor.role, action, target, metadata });
}

function safeCommandList(input: string): string {
  const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const allowed = lines.every((line) =>
    /^rewards grant \{player\} [a-zA-Z0-9_-]{1,32}$/.test(line)
    || /^lp user \{player\} parent add [a-zA-Z0-9_-]{1,32}$/.test(line)
    || /^give \{player\} [a-z0-9:_-]{1,64} [1-9]\d{0,3}$/.test(line),
  );
  if (!allowed) throw new HttpError(400, 'INVALID', 'Product commands contain an unsupported command template.');
  return lines.join('\n');
}

function amountToPaise(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) {
    throw new HttpError(400, 'INVALID', 'Amount is outside the supported range.');
  }
  return Math.round(amount * 100);
}

function collectionRoutes(
  path: string,
  model: Model<Record<string, unknown>>,
  readPermission: string,
  writePermission: string,
  schema: z.ZodObject<z.ZodRawShape>,
  transform: (body: Record<string, unknown>, creating: boolean) => Record<string, unknown> = (body) => body,
): void {
  adminRouter.get(path, requirePermission(readPermission), asyncRoute(async (_req, res) => {
    const records = await model.find({}).sort({ createdAt: -1 }).lean();
    return res.json(records.map((row) => resourceRow(path, row as Record<string, unknown>)));
  }));
  adminRouter.post(path, requirePermission(writePermission), asyncRoute(async (req, res) => {
    const body = transform(validateBody(schema, req) as Record<string, unknown>, true);
    if (path === '/products' && typeof body.commands === 'string') body.commands = safeCommandList(body.commands);
    if (path === '/coupons') body.used = 0;
    const record = await model.create(body as Partial<Record<string, unknown>>);
    await writeAudit(req, `Create ${path.slice(1)}`, String(record._id), 'Resource created.');
    return res.status(201).json(resourceRow(path, record.toObject() as Record<string, unknown>));
  }));
  adminRouter.put(`${path}/:id`, requirePermission(writePermission), asyncRoute(async (req, res) => {
    const id = routeId(req);
    const current = await model.findById(toObjectId(id)).lean() as Record<string, unknown> | null;
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'The requested resource was not found.');
    const delta = validateBody(schema.partial(), req) as Record<string, unknown>;
    const currentFields = new Map(Object.entries(current));
    const merged = Object.fromEntries(Object.keys(schema.shape).map((field) => [field, currentFields.get(field)]));
    if (path === '/products') merged.price = Number(currentFields.get('pricePaise') ?? 0) / 100;
    if (path === '/coupons') {
      merged.discount = currentFields.get('kind') === 'Flat'
        ? Number(currentFields.get('discountPaise') ?? 0) / 100
        : currentFields.get('discount');
      merged.minimum = Number(currentFields.get('minimumPaise') ?? 0) / 100;
    }
    const parsed = schema.safeParse({ ...merged, ...delta });
    if (!parsed.success) throw new HttpError(400, 'INVALID', 'Resource fields are invalid.');
    const body = transform(parsed.data as Record<string, unknown>, false);
    if (path === '/products' && typeof body.commands === 'string') body.commands = safeCommandList(body.commands);
    const record = await model.findOneAndUpdate({ _id: toObjectId(id) }, { $set: body }, { returnDocument: 'after', runValidators: true }).lean();
    if (!record) throw new HttpError(404, 'NOT_FOUND', 'The requested resource was not found.');
    await writeAudit(req, `Update ${path.slice(1)}`, id, 'Resource updated.');
    return res.json(resourceRow(path, record as Record<string, unknown>));
  }));
  if (path === '/servers') {
    adminRouter.delete(`${path}/:id`, requirePermission(writePermission), (_req, _res, next) => {
      next(new HttpError(400, 'INVALID', 'Server realms cannot be deleted.'));
    });
  } else {
    adminRouter.delete(`${path}/:id`, requirePermission(writePermission), asyncRoute(async (req, res) => {
      const id = routeId(req);
      const deleted = await model.findOneAndDelete({ _id: toObjectId(id) });
      if (!deleted) throw new HttpError(404, 'NOT_FOUND', 'The requested resource was not found.');
      await writeAudit(req, `Delete ${path.slice(1)}`, id, 'Resource deleted.');
      return res.status(204).end();
    }));
  }
}

const productSchema = z.object({
  title: z.string().trim().min(1).max(100),
  category: z.enum(categories),
  price: z.number().min(0).max(10_000_000),
  discount: z.number().int().min(0).max(100).default(0),
  commands: z.string().max(2000).default(''),
  perks: z.string().max(2000).default(''),
  active: z.boolean().default(true),
}).strict();

const couponSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/),
  kind: z.enum(['Percent', 'Flat']),
  discount: z.number().positive(),
  minimum: z.number().nonnegative().default(0),
  expiry: z.string().date(),
  limit: z.number().int().positive(),
  active: z.boolean().default(true),
}).strict().superRefine((row, context) => {
  if (row.kind === 'Percent' && row.discount > 100) context.addIssue({ code: 'custom', message: 'Percent coupons cannot exceed 100.' });
});

const staffSchema = z.object({
  name: z.string().trim().min(1).max(80),
  username: z.string().regex(/^[a-zA-Z0-9_]{3,16}$/),
  role: z.string().trim().min(1).max(40),
  joined: z.string().date(),
  bio: z.string().max(2000).default(''),
  socials: z.string().max(500).default(''),
  active: z.boolean().default(true),
}).strict();

const announcementSchema = z.object({
  title: z.string().trim().min(1).max(200), tags: z.string().max(200).default(''),
  body: z.string().min(1).max(10_000), pinned: z.boolean().default(false), published: z.boolean().default(false),
}).strict();

const changelogSchema = z.object({
  version: z.string().trim().min(1).max(40), added: z.string().max(5000).default(''),
  improved: z.string().max(5000).default(''), fixed: z.string().max(5000).default(''),
  removed: z.string().max(5000).default(''), published: z.boolean().default(false),
}).strict().superRefine((row, context) => {
  if (![row.added, row.improved, row.fixed, row.removed].some((value) => value.trim())) {
    context.addIssue({ code: 'custom', message: 'At least one change field is required.' });
  }
});

const realmSchema = z.object({
  name: z.string().trim().min(1).max(80), version: z.string().max(40),
  capacity: z.number().int().min(1).max(100_000), status: z.enum(['Online', 'Offline', 'Maintenance']).default('Offline'),
}).strict();

collectionRoutes('/products', models.Product, 'store', 'catalog', productSchema, (body) => ({
  ...body,
  ...(typeof body.price === 'number' ? { pricePaise: amountToPaise(body.price) } : {}),
}));
collectionRoutes('/coupons', models.Coupon, 'store', 'catalog', couponSchema, (body) => {
  const result: Record<string, unknown> = {
    ...body,
    ...(typeof body.code === 'string' ? { codeKey: body.code.toUpperCase() } : {}),
    ...(typeof body.minimum === 'number' ? { minimumPaise: amountToPaise(body.minimum) } : {}),
    ...(body.kind === 'Flat' && typeof body.discount === 'number' ? { discountPaise: amountToPaise(body.discount) } : {}),
  };
  delete result.minimum;
  if (body.kind === 'Flat') delete result.discount;
  return result;
});
collectionRoutes('/staff', models.StaffMember, 'staff', 'directory', staffSchema);
collectionRoutes('/announcements', models.Announcement, 'content', 'publish', announcementSchema);
collectionRoutes('/changelogs', models.Changelog, 'content', 'publish', changelogSchema);
collectionRoutes('/servers', models.Realm, 'servers', 'operate', realmSchema, (body, creating) => creating
  ? { players: 0, tps: 0, cpu: 0, ram: 0, uptime: '0m', ...body }
  : body);

adminRouter.get('/dashboard', asyncRoute(async (req, res) => {
  const actor = actorOf(req);
  const roleRow = actor.role === 'Owner' ? null : await models.RoleMatrix.findOne({ key: 'current' }).lean();
  const matrix = roleRow?.matrix as Record<string, unknown> | undefined;
  const rolePermissions = matrix ? new Map(Object.entries(matrix)).get(actor.role) : undefined;
  const effective = actor.role === 'Owner'
    ? fullOwner
    : Array.isArray(rolePermissions)
      ? rolePermissions
      : (initialMatrix[actor.role] ?? []);
  const grants = (permission: string) => actor.role === 'Owner' || effective.includes(permission);
  const [canStore, canSupport, canApprovals, canServers, canLogs] = [
    grants('store'), grants('support'), grants('approvals'), grants('servers'), grants('logs'),
  ];

  const [realmDocs, activityDocs, pendingApprovals] = await Promise.all([
    models.Realm.find({}).lean(),
    canLogs ? models.AuditLog.find({ channel: 'Admin audit' }).sort({ createdAt: -1 }).limit(20).lean() : Promise.resolve([]),
    canApprovals ? models.Approval.countDocuments({ status: 'Pending' }) : Promise.resolve(0),
  ]);
  const now = new Date();
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 13);
  const end = new Date(now);
  end.setUTCHours(24, 0, 0, 0);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [playerCounts, orderTotals, monthTotals, supportCounts] = await Promise.all([
    models.Player.aggregate([
      { $match: { lastSeen: { $gte: start, $lt: end } } },
      { $group: { _id: { $dateToString: { date: '$lastSeen', format: '%Y-%m-%d', timezone: 'UTC' } }, count: { $sum: 1 } } },
    ]),
    canStore
      ? models.Order.aggregate([
        { $match: { payment: 'Verified', refund: { $ne: 'Refunded' }, created: { $gte: start, $lt: end } } },
        { $group: { _id: { $dateToString: { date: '$created', format: '%Y-%m-%d', timezone: 'UTC' } }, sum: { $sum: '$totalPaise' } } },
      ])
      : Promise.resolve([]),
    canStore
      ? models.Order.aggregate([
        { $match: { payment: 'Verified', refund: { $ne: 'Refunded' }, created: { $gte: monthStart, $lt: end } } },
        { $group: { _id: null, sum: { $sum: '$totalPaise' } } },
      ])
      : Promise.resolve([]),
    canSupport
      ? Promise.all([
        models.Ticket.countDocuments({ status: 'Open' }),
        models.Appeal.countDocuments({ status: 'Pending' }),
      ])
      : Promise.resolve([null, null] as const),
  ]);
  const playerCountByDate = new Map(playerCounts.map((point) => [String(point._id), Number(point.count)]));
  const revenueByDate = new Map(orderTotals.map((point) => [String(point._id), Number(point.sum)]));
  const [tickets, appeals] = supportCounts;
  const series = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const day = date.toISOString().slice(0, 10);
    return {
      date: day,
      players: playerCountByDate.get(day) ?? 0,
      revenue: canStore ? (revenueByDate.get(day) ?? 0) / 100 : null,
    };
  });
  const liveRealms = realmDocs.filter((realm) => realm.status === 'Online');
  return res.json({
    online: liveRealms.reduce((total, realm) => total + Number(realm.players ?? 0), 0),
    revenue: canStore ? Number(monthTotals[0]?.sum ?? 0) / 100 : null,
    tickets,
    appeals,
    approvals: canApprovals ? pendingApprovals : null,
    tps: liveRealms.length ? Number((liveRealms.reduce((sum, realm) => sum + Number(realm.tps ?? 0), 0) / liveRealms.length).toFixed(2)) : 0,
    series,
    realms: canServers ? realmDocs.map((realm) => publicRow(realm as Record<string, unknown>)) : [],
    activity: canLogs ? activityDocs.map((event) => eventRow(event as Record<string, unknown>)) : [],
  });
}));

adminRouter.get('/roles', requirePermission('roles'), asyncRoute(async (_req, res) => {
  const row = await models.RoleMatrix.findOne({ key: 'current' }).lean();
  return res.json(row?.matrix ?? initialMatrix);
}));

adminRouter.put('/roles', requirePermission('roles'), asyncRoute(async (req, res) => {
  const body = validateBody(z.record(z.string(), z.array(z.enum(permissionKeys))), req);
  const matrix = body as Record<string, string[]>;
  const grantsByRole = new Map(Object.entries(matrix));
  if (JSON.stringify([...new Set(matrix.Owner ?? [])].sort()) !== JSON.stringify([...fullOwner].sort())) {
    throw new HttpError(400, 'INVALID', 'Owner permissions are immutable and must retain full access.');
  }
  if (Object.keys(matrix).some((role) => !roles.includes(role as typeof roles[number])) || roles.some((role) => !Array.isArray(grantsByRole.get(role)))) {
    throw new HttpError(400, 'INVALID', 'A complete role matrix is required.');
  }
  if (roles.some((role) => role !== 'Owner' && (grantsByRole.get(role) ?? []).includes('roles'))) {
    throw new HttpError(400, 'INVALID', 'Only Owner may have the roles permission.');
  }
  const readDependencies: Record<string, string> = {
    moderate: 'players', catalog: 'store', payments: 'store', reply: 'support',
    appeals: 'support', directory: 'staff', publish: 'content', operate: 'servers',
  };
  for (const [role, grants] of Object.entries(matrix)) {
    const set = new Set(grants);
    for (const [child, parent] of Object.entries(readDependencies)) {
      if (set.has(child) && !set.has(parent)) throw new HttpError(400, 'INVALID', `${child} requires ${parent}.`);
    }
    if (!['Owner', 'Manager'].includes(role) && set.has('approvals')) {
      throw new HttpError(400, 'INVALID', 'Only Owner and Manager may have approvals.');
    }
  }
  await models.RoleMatrix.updateOne({ key: 'current' }, { $set: { matrix } }, { upsert: true });
  await writeAudit(req, 'Update roles', 'Role matrix', 'Permission matrix updated.');
  return res.status(204).end();
}));

adminRouter.get('/players', requirePermission('players'), asyncRoute(async (_req, res) => {
  const records = await models.Player.find({}).sort({ lastSeen: -1 }).lean();
  return res.json(records.map((row) => playerRow(row as Record<string, unknown>)));
}));
adminRouter.get('/players/:id', requirePermission('players'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const player = await models.Player.findOne({ uuid: id }).lean();
  if (!player) throw new HttpError(404, 'NOT_FOUND', 'The requested player was not found.');
  const [history, orderStats] = await Promise.all([
    models.Punishment.find({ playerId: player.uuid }).sort({ createdAt: -1 }).lean(),
    models.Order.aggregate([
      { $match: { username: player.username, payment: 'Verified' } },
      { $group: { _id: null, count: { $sum: 1 }, spent: { $sum: '$totalPaise' } } },
    ]),
  ]);
  return res.json({
    ...playerRow(player as Record<string, unknown>),
    history: history.map((row) => eventRow(row as Record<string, unknown>)),
    orderCount: orderStats[0]?.count ?? 0,
    spent: Number(orderStats[0]?.spent ?? 0) / 100,
  });
}));
adminRouter.get('/punishments', requirePermission('players'), asyncRoute(async (_req, res) => {
  await models.Punishment.updateMany(
    { status: 'Active', expiresAt: { $lte: new Date(), $ne: null } },
    { $set: { status: 'Expired' } },
  );
  const rows = await models.Punishment.find({}).sort({ createdAt: -1 }).lean();
  return res.json(rows.map((row) => eventRow(row as Record<string, unknown>)));
}));

adminRouter.post('/players/:id/notes', requirePermission('moderate'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const { body } = validateBody(z.object({ body: z.string().trim().min(1).max(5000) }).strict(), req);
  const actor = actorOf(req);
  const note = `${actor.name} · ${body}`;
  const player = await models.Player.findOneAndUpdate({ uuid: id }, { $push: { notes: note } }, { returnDocument: 'after' });
  if (!player) throw new HttpError(404, 'NOT_FOUND', 'The requested player was not found.');
  await writeAudit(req, 'Player note', String(player.username), 'A moderation note was added.');
  return res.status(204).end();
}));

adminRouter.post('/players/:id/punishments', requirePermission('moderate'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const body = validateBody(z.object({
    action: z.enum(actions), hours: z.number().int().min(0).max(8760), reason: z.string().trim().min(1).max(5000),
  }).strict(), req);
  const player = await models.Player.findOne({ uuid: id }).lean();
  if (!player) throw new HttpError(404, 'NOT_FOUND', 'The requested player was not found.');
  const timed = body.action === 'Mute' || body.action === 'Temp Ban';
  if ((timed && body.hours < 1) || (!timed && body.hours !== 0)) throw new HttpError(400, 'INVALID', 'Hours are invalid for this action.');
  const realm = typeof player.realm === 'string'
    ? await models.Realm.findOne({ name: player.realm, status: 'Online' }).lean()
    : null;
  if (body.action === 'Unban') {
    const active = await models.Punishment.findOneAndUpdate(
      { playerId: player.uuid, action: { $in: ['Temp Ban', 'Perm Ban'] }, status: 'Active' },
      { $set: { status: 'Revoked' } },
      { returnDocument: 'after' },
    );
    if (!active) throw new HttpError(409, 'CONFLICT', 'There is no active ban to revoke.');
  } else if (body.action === 'Temp Ban' || body.action === 'Perm Ban') {
    const activeBan = await models.Punishment.exists({
      playerId: player.uuid, action: { $in: ['Temp Ban', 'Perm Ban'] }, status: 'Active',
    });
    if (activeBan) throw new HttpError(409, 'CONFLICT', 'The player already has an active ban.');
  }
  const actor = actorOf(req);
  const created = await models.Punishment.create({
    playerId: player.uuid,
    username: player.username,
    action: body.action,
    hours: body.hours,
    reason: body.reason,
    actor: actor.name,
    status: body.action === 'Warn' || body.action === 'Kick' || body.action === 'Unban' ? 'Logged' : 'Active',
    expiresAt: timed ? new Date(Date.now() + body.hours * 3_600_000) : null,
    realmId: realm?._id,
  });
  if (realm) {
    await models.BridgeCommand.create({
      realmId: realm._id,
      kind: body.action.toLowerCase().replace(' ', ''),
      args: { username: player.username, hours: body.hours, reason: body.reason },
      status: 'Pending',
      attempts: 0,
    });
  }
  await writeAudit(req, body.action, String(player.username), `Punishment ${String(created._id)} recorded.`);
  return res.status(204).end();
}));

adminRouter.get('/orders', requirePermission('store'), asyncRoute(async (_req, res) => {
  const rows = await models.Order.find({}).sort({ created: -1 }).lean();
  return res.json(rows.map((row) => moneyRow(row as Record<string, unknown>)));
}));

async function verifyPayment(order: Record<string, unknown>): Promise<void> {
  if (!config.RAZORPAY_KEY_ID || !config.RAZORPAY_KEY_SECRET) return;
  const paymentId = order.paymentId;
  if (typeof paymentId !== 'string' || !paymentId) throw new HttpError(409, 'CONFLICT', 'The order has no verified payment.');
  const client = new Razorpay({ key_id: config.RAZORPAY_KEY_ID, key_secret: config.RAZORPAY_KEY_SECRET });
  const payment = await client.payments.fetch(paymentId);
  if ((payment as { status?: string }).status !== 'captured') throw new HttpError(409, 'CONFLICT', 'The payment is not captured.');
}

adminRouter.post('/orders/:id/redeliver', requirePermission('payments'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const order = await models.Order.findOne({ _id: toObjectId(id) }).lean();
  if (!order) throw new HttpError(404, 'NOT_FOUND', 'The requested order was not found.');
  if (order.payment !== 'Verified' || order.refund !== 'None') throw new HttpError(409, 'CONFLICT', 'Only verified, non-refunded orders can be redelivered.');
  await verifyPayment(order as Record<string, unknown>);
  const lease = newToken(12);
  const now = new Date();
  const staleBefore = new Date(now.getTime() - 5 * 60_000);
  const claimed = await models.Order.findOneAndUpdate(
    {
      _id: order._id,
      payment: 'Verified',
      refund: 'None',
      $or: [
        { deliveryLease: null },
        { deliveryLeaseAt: { $lte: staleBefore } },
        { deliveryLeaseAt: { $exists: false } },
      ],
    },
    { $set: { deliveryLease: lease, deliveryLeaseAt: now, delivery: 'Waiting' }, $inc: { deliveries: 1 } },
    { returnDocument: 'after' },
  );
  if (!claimed) throw new HttpError(409, 'CONFLICT', 'A delivery attempt is already in progress.');
  const realm = claimed.realmId
    ? await models.Realm.findOne({ _id: claimed.realmId, status: 'Online' }).lean()
    : null;
  if (!realm) {
    await models.Order.updateOne({ _id: claimed._id, deliveryLease: lease }, { $set: { deliveryLease: null, deliveryLeaseAt: null, delivery: 'Failed' } });
    throw new HttpError(503, 'DELIVERY_FAILED', 'The target realm is unavailable.');
  }
  const product = claimed.productId
    ? await models.Product.findOne({ _id: claimed.productId, active: true }).lean()
    : await models.Product.findOne({ title: claimed.product, active: true }).lean();
  if (!product) {
    await models.Order.updateOne({ _id: claimed._id, deliveryLease: lease }, { $set: { deliveryLease: null, deliveryLeaseAt: null, delivery: 'Failed' } });
    throw new HttpError(409, 'CONFLICT', 'The product is no longer available for delivery.');
  }
  const commands = typeof product.commands === 'string'
    ? product.commands.split(/\r?\n/).map((command) => command.trim()).filter(Boolean)
    : [];
  await models.BridgeCommand.create({
    realmId: realm._id, kind: 'grant', args: { username: claimed.username, commands },
    orderId: claimed._id, status: 'Pending', attempts: 0,
  });
  await audit({ channel: 'Store delivery', actor: actorOf(req).name, role: actorOf(req).role, action: 'Redeliver', target: id, metadata: 'Delivery command queued.' });
  await writeAudit(req, 'Redeliver order', id, 'Delivery command queued.');
  return res.status(204).end();
}));

adminRouter.post('/orders/:id/refund', requirePermission('payments'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const order = await models.Order.findOne({ _id: toObjectId(id) }).lean();
  if (!order) throw new HttpError(404, 'NOT_FOUND', 'The requested order was not found.');
  if (order.payment !== 'Verified' || order.refund !== 'None') throw new HttpError(409, 'CONFLICT', 'Only verified, non-refunded orders can be refunded.');
  await verifyPayment(order as Record<string, unknown>);
  const updated = await models.Order.findOneAndUpdate(
    { _id: order._id, payment: 'Verified', refund: 'None' },
    { $set: { refund: 'Requested' } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new HttpError(409, 'CONFLICT', 'The order refund state changed.');
  await writeAudit(req, 'Refund request', id, 'Refund review requested.');
  return res.status(204).end();
}));

adminRouter.get('/agents', requirePermission('support'), asyncRoute(async (_req, res) => {
  const agents = await models.User.find({ status: 'Active' }).select('name').lean();
  return res.json(agents.map((agent) => String(agent.name)));
}));
adminRouter.get('/tickets', requirePermission('support'), asyncRoute(async (_req, res) => {
  const tickets = await models.Ticket.find({}).sort({ updatedAt: -1 }).lean();
  return res.json(tickets.map((ticket) => publicRow(ticket as Record<string, unknown>)));
}));
adminRouter.put('/tickets/:id', requirePermission('reply'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const body = validateBody(z.object({
    assignee: z.string().trim().min(1).max(80).optional(),
    status: z.enum(['Open', 'Waiting', 'Closed']).optional(),
  }).strict().refine((value) => Object.keys(value).length > 0), req);
  const ticket = await models.Ticket.findOneAndUpdate({ _id: toObjectId(id) }, { $set: { ...body, updatedAt: new Date() } });
  if (!ticket) throw new HttpError(404, 'NOT_FOUND', 'The requested ticket was not found.');
  await writeAudit(req, 'Update ticket', id, 'Ticket state updated.');
  return res.status(204).end();
}));
adminRouter.post('/tickets/:id/messages', requirePermission('reply'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const body = validateBody(z.object({ body: z.string().trim().min(1).max(5000), internal: z.boolean().default(false) }).strict(), req);
  const ticket = await models.Ticket.findById(toObjectId(id));
  if (!ticket) throw new HttpError(404, 'NOT_FOUND', 'The requested ticket was not found.');
  const actor = actorOf(req);
  const oldMessages = Array.isArray(ticket.messages)
    ? ticket.messages as Array<Record<string, unknown>>
    : [];
  const messages = [...oldMessages, {
    author: actor.name, created: new Date().toISOString(), body: body.body, internal: body.internal,
  }];
  ticket.messages = messages;
  ticket.updatedAt = new Date();
  if (!body.internal) ticket.status = 'Waiting';
  await ticket.save();
  if (!body.internal && typeof ticket.email === 'string') {
    await enqueueMail('Ticket Reply', ticket.email, {
      name: typeof ticket.username === 'string' ? ticket.username : 'there',
      message: body.body,
    }, { dedupeKey: `ticket-reply:${String(ticket._id)}:${messages.length}` });
  }
  await writeAudit(req, body.internal ? 'Internal ticket note' : 'Ticket reply', id, body.internal ? 'Private note added.' : 'Public response sent.');
  return res.status(204).end();
}));

adminRouter.get('/appeals', requirePermission('support'), asyncRoute(async (_req, res) => {
  const appeals = await models.Appeal.find({}).sort({ createdAt: -1 }).lean();
  return res.json(appeals.map((appeal) => publicRow(appeal as Record<string, unknown>)));
}));
adminRouter.post('/appeals/:id/review', requirePermission('appeals'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const body = validateBody(z.object({
    status: z.enum(['Approved', 'Denied', 'Info requested']), reply: z.string().max(5000).default(''),
  }).strict(), req);
  const appeal = await models.Appeal.findOneAndUpdate(
    { _id: toObjectId(id), status: { $in: ['Pending', 'Info requested'] } },
    { $set: { status: body.status, reply: body.reply } },
    { returnDocument: 'after' },
  );
  if (!appeal) throw new HttpError(409, 'CONFLICT', 'This appeal is already closed or missing.');
  if (body.status === 'Approved' && appeal.punishmentId) {
    const punishment = await models.Punishment.findOneAndUpdate(
      { _id: appeal.punishmentId, status: 'Active', action: { $in: ['Temp Ban', 'Perm Ban'] } },
      { $set: { status: 'Revoked' } },
      { returnDocument: 'after' },
    );
    if (punishment?.realmId) await models.BridgeCommand.create({
      realmId: punishment.realmId, kind: 'unban', args: { username: punishment.username },
      status: 'Pending', attempts: 0,
    });
  }
  if (typeof appeal.email === 'string') {
    await enqueueMail('Appeal Decision', appeal.email, {
      name: typeof appeal.username === 'string' ? appeal.username : 'there',
      message: body.reply,
    }, { dedupeKey: `appeal:${String(appeal._id)}` });
  }
  await writeAudit(req, 'Appeal decision', id, `Decision: ${body.status}.`);
  return res.status(204).end();
}));

adminRouter.get('/approvals', requirePermission('approvals'), asyncRoute(async (_req, res) => {
  const rows = await models.Approval.find({}).sort({ verified: -1 }).lean();
  return res.json(rows.map((row) => publicRow(row as Record<string, unknown>)));
}));
adminRouter.post('/approvals/:id/decision', requirePermission('approvals'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const body = validateBody(z.object({
    status: z.enum(['Approved', 'Rejected']), role: z.enum(roles).optional(), reason: z.string().max(1000).default(''),
  }).strict(), req);
  const actor = actorOf(req);
  if (body.status === 'Rejected' && !body.reason.trim()) throw new HttpError(400, 'INVALID', 'A rejection reason is required.');
  if (body.status === 'Approved' && !body.role) throw new HttpError(400, 'INVALID', 'An approved account must receive a role.');
  if (actor.role === 'Manager' && (body.role === 'Owner' || body.role === 'Manager')) {
    throw new HttpError(403, 'FORBIDDEN', 'Managers cannot assign Owner or Manager.');
  }
  const approval = await models.Approval.findOneAndUpdate(
    { _id: toObjectId(id), status: 'Pending' },
    { $set: { status: body.status, role: body.status === 'Approved' ? body.role : 'Helper', reason: body.reason } },
    { returnDocument: 'after' },
  );
  if (!approval) throw new HttpError(409, 'CONFLICT', 'This approval has already been decided.');
  await models.User.updateOne(
    { _id: approval.userId, status: 'Pending' },
    { $set: { status: body.status === 'Approved' ? 'Active' : 'Rejected', role: body.status === 'Approved' ? body.role : 'Helper' } },
  );
  const template = body.status === 'Approved' ? 'Account Approved' : 'Account Rejected';
  await enqueueMail(template, String(approval.email), {
    name: String(approval.name), message: body.status === 'Rejected' ? body.reason : 'Your account is ready.',
  }, { dedupeKey: `approval:${String(approval._id)}` });
  await writeAudit(req, `Account ${body.status.toLowerCase()}`, id, `Applicant ${body.status.toLowerCase()}.`);
  return res.status(204).end();
}));

adminRouter.get('/staff/:staffId/contributions', requirePermission('staff'), asyncRoute(async (req, res) => {
  const staffId = validateParams(z.object({ staffId: idSchema }).strict(), req).staffId;
  const staff = await models.StaffMember.findById(toObjectId(staffId)).lean();
  if (!staff) throw new HttpError(404, 'NOT_FOUND', 'The requested staff record was not found.');
  const contributions = Array.isArray(staff.contributions) ? staff.contributions : [];
  return res.json(contributions.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const contribution = item as Record<string, unknown>;
    const result: Record<string, unknown> = { ...contribution, id: String(contribution._id) };
    delete result._id;
    return result;
  }));
}));
adminRouter.post('/staff/:staffId/contributions', requirePermission('directory'), asyncRoute(async (req, res) => {
  const staffId = validateParams(z.object({ staffId: idSchema }).strict(), req).staffId;
  const body = validateBody(z.object({
    category: z.enum(['Builds', 'Plugins', 'Events', 'Tickets resolved', 'Milestones']),
    description: z.string().trim().min(1).max(500), date: z.string().date(),
  }).strict(), req);
  const contribution = { ...body, _id: new mongoose.Types.ObjectId() };
  const staff = await models.StaffMember.findOneAndUpdate(
    { _id: toObjectId(staffId) }, { $push: { contributions: contribution } }, { returnDocument: 'after' },
  );
  if (!staff) throw new HttpError(404, 'NOT_FOUND', 'The requested staff record was not found.');
  await writeAudit(req, 'Create staff contribution', staffId, 'Directory contribution created.');
  return res.status(201).json({ ...body, id: String(contribution._id) });
}));
adminRouter.put('/staff/:staffId/contributions/:contributionId', requirePermission('directory'), asyncRoute(async (req, res) => {
  const params = validateParams(z.object({ staffId: idSchema, contributionId: idSchema }).strict(), req);
  const patch = validateBody(z.object({
    category: z.enum(['Builds', 'Plugins', 'Events', 'Tickets resolved', 'Milestones']).optional(),
    description: z.string().trim().min(1).max(500).optional(),
    date: z.string().date().optional(),
  }).strict().refine((value) => Object.keys(value).length > 0), req);
  const staff = await models.StaffMember.findById(toObjectId(params.staffId));
  if (!staff) throw new HttpError(404, 'NOT_FOUND', 'The requested staff record was not found.');
  const contributions = Array.isArray(staff.contributions)
    ? staff.contributions as Array<Record<string, unknown>>
    : [];
  const contribution = contributions.find((item) => String(item._id) === params.contributionId);
  if (!contribution) throw new HttpError(404, 'NOT_FOUND', 'The requested contribution was not found.');
  Object.assign(contribution, patch);
  staff.contributions = contributions;
  await staff.save();
  await writeAudit(req, 'Update staff contribution', params.contributionId, 'Directory contribution updated.');
  return res.status(204).end();
}));
adminRouter.delete('/staff/:staffId/contributions/:contributionId', requirePermission('directory'), asyncRoute(async (req, res) => {
  const params = validateParams(z.object({ staffId: idSchema, contributionId: idSchema }).strict(), req);
  const staff = await models.StaffMember.findById(toObjectId(params.staffId));
  if (!staff) throw new HttpError(404, 'NOT_FOUND', 'The requested staff record was not found.');
  const contributions = Array.isArray(staff.contributions)
    ? staff.contributions as Array<Record<string, unknown>>
    : [];
  const remaining = contributions.filter((item) => String(item._id) !== params.contributionId);
  if (remaining.length === contributions.length) throw new HttpError(404, 'NOT_FOUND', 'The requested contribution was not found.');
  staff.contributions = remaining;
  await staff.save();
  await writeAudit(req, 'Delete staff contribution', params.contributionId, 'Directory contribution removed.');
  return res.status(204).end();
}));

adminRouter.put('/banner', requirePermission('publish'), asyncRoute(async (req, res) => {
  const body = validateBody(z.object({
    maintenance: z.boolean(), banner: z.string().max(1000), rules: z.string().max(5000), faq: z.string().max(5000),
  }).strict(), req);
  await models.SiteConfig.updateOne({ key: 'global' }, { $set: body }, { upsert: true });
  await writeAudit(req, 'Update global banner', 'Site config', 'Public site messaging updated.');
  return res.status(204).end();
}));

adminRouter.get('/map', requirePermission('servers'), asyncRoute(async (_req, res) => {
  const target = new URL(config.MAP_HEALTH_URL);
  if (target.protocol !== 'https:' || target.hostname !== 'map.specxy.net') {
    throw new HttpError(503, 'UNAVAILABLE', 'Map health target is not allowlisted.');
  }
  let status = 'Offline';
  try {
    const response = await fetch(target, { signal: AbortSignal.timeout(2_000), redirect: 'manual' });
    if (response.ok) status = 'Online';
  } catch {
    status = 'Offline';
  }
  return res.json({ status, checked: new Date().toISOString() });
}));

adminRouter.post('/servers/:id/broadcast', requirePermission('operate'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const { message } = validateBody(z.object({ message: z.string().trim().min(1).max(300) }).strict(), req);
  const realm = await models.Realm.findOne({ _id: toObjectId(id), status: 'Online' }).lean();
  if (!realm) throw new HttpError(409, 'CONFLICT', 'Broadcast requires an online realm.');
  const safeMessage = Array.from(message).filter((character) => {
    const code = character.codePointAt(0) ?? 0;
    return code >= 32 && code !== 127;
  }).join('');
  await models.BridgeCommand.create({ realmId: realm._id, kind: 'broadcast', args: { message: safeMessage }, status: 'Pending', attempts: 0 });
  await writeAudit(req, 'Broadcast', String(realm.name), 'Broadcast command queued.');
  return res.status(204).end();
}));
adminRouter.post('/servers/:id/maintenance', requirePermission('operate'), asyncRoute(async (req, res) => {
  const id = routeId(req);
  const realm = await models.Realm.findOne({ _id: toObjectId(id) });
  if (!realm) throw new HttpError(404, 'NOT_FOUND', 'The requested realm was not found.');
  if (realm.status !== 'Online' && realm.status !== 'Maintenance') {
    throw new HttpError(409, 'CONFLICT', 'Maintenance requires an online realm.');
  }
  const nextStatus = realm.status === 'Maintenance' ? 'Online' : 'Maintenance';
  const operationId = newToken(8);
  const now = new Date();
  const staleBefore = new Date(now.getTime() - 5 * 60_000);
  const claimed = await models.Realm.findOneAndUpdate(
    {
      _id: realm._id,
      status: realm.status,
      $or: [
        { maintenanceOp: null },
        { maintenanceOpAt: { $lte: staleBefore } },
        { maintenanceOpAt: { $exists: false } },
      ],
    },
    { $set: { maintenanceOp: operationId, maintenanceOpAt: now } },
    { returnDocument: 'after' },
  );
  if (!claimed) throw new HttpError(409, 'CONFLICT', 'A realm state transition is already in progress.');
  try {
    await models.BridgeCommand.create({
      realmId: realm._id,
      kind: 'maintenance',
      args: { enabled: nextStatus === 'Maintenance', operationId },
      status: 'Pending',
      attempts: 0,
    });
  } catch (error) {
    await models.Realm.updateOne({ _id: realm._id, maintenanceOp: operationId }, { $set: { maintenanceOp: null, maintenanceOpAt: null } });
    throw error;
  }
  await writeAudit(req, 'Realm maintenance', String(realm.name), `Realm transition to ${nextStatus} queued.`);
  return res.status(204).end();
}));

adminRouter.get('/logs', requirePermission('logs'), asyncRoute(async (_req, res) => {
  const rows = await models.AuditLog.find({}).sort({ createdAt: -1 }).limit(10_000).lean();
  return res.json(rows.map((row) => eventRow(row as Record<string, unknown>)));
}));

adminRouter.put('/profile', asyncRoute(async (req, res) => {
  const actor = actorOf(req);
  const body = validateBody(z.object({
    name: z.string().trim().min(2).max(80),
    username: z.string().regex(/^[a-zA-Z0-9_]{3,16}$/),
    twoFactor: z.boolean(),
    notifications: z.boolean(),
  }).strict(), req);
  const usernameKey = body.username.toLowerCase();
  const changed = await models.User.findOneAndUpdate(
    { _id: toObjectId(actor.id), $or: [{ usernameKey: actor.username.toLowerCase() }, { usernameKey }] },
    { $set: { ...body, usernameKey } },
    { returnDocument: 'after' },
  );
  if (!changed) throw new HttpError(409, 'CONFLICT', 'That username is already in use.');
  await writeAudit(req, 'Update profile', actor.username, 'Profile settings updated.');
  return res.status(204).end();
}));

adminRouter.put('/password', asyncRoute(async (req, res) => {
  const actor = actorOf(req);
  const body = validateBody(z.object({ current: z.string().min(1).max(128), password: passwordSchema }).strict(), req);
  const user = await models.User.findById(toObjectId(actor.id));
  if (!user || !await bcrypt.compare(body.current, String(user.passwordHash))) {
    throw new HttpError(401, 'INVALID_LOGIN', 'Current password is incorrect.');
  }
  user.passwordHash = await bcrypt.hash(body.password, 12);
  await user.save();
  await models.Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  clearCookie(res);
  await writeAudit(req, 'Change password', actor.username, 'All active sessions revoked.');
  return res.status(204).end();
}));

adminRouter.delete('/sessions/:deviceId', asyncRoute(async (req, res) => {
  const actor = actorOf(req);
  const { deviceId } = validateParams(z.object({ deviceId: idSchema }).strict(), req);
  if (deviceId === req.sessionDeviceId) throw new HttpError(400, 'INVALID', 'The current session cannot be revoked here.');
  const session = await models.Session.findOne({ deviceId, userId: toObjectId(actor.id), revokedAt: null });
  if (!session) throw new HttpError(404, 'NOT_FOUND', 'The requested session was not found.');
  session.revokedAt = new Date();
  await session.save();
  return res.status(204).end();
}));

adminRouter.put('/links', requirePermission('config'), asyncRoute(async (req, res) => {
  const schema = z.object({
    Home: z.string().url(), Store: z.string().url(), Map: z.string().url(),
    Support: z.string().url(), Staff: z.string().url(), Logs: z.string().url(),
  }).strict();
  const links = validateBody(schema, req);
  for (const value of Object.values(links)) {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) throw new HttpError(400, 'INVALID', 'All public links must be HTTPS URLs without embedded credentials.');
  }
  await models.SiteConfig.updateOne({ key: 'global' }, { $set: { links } }, { upsert: true });
  await writeAudit(req, 'Update public links', 'Site config', 'Public links updated.');
  return res.status(204).end();
}));

adminRouter.get('/templates', requirePermission('config'), asyncRoute(async (_req, res) => {
  const saved = await models.EmailTemplate.find({}).lean();
  const byId = new Map(saved.map((template) => [String(template.id), template]));
  return res.json(DEFAULT_TEMPLATES.map(([id, subject, body]) => ({
    id,
    subject: typeof byId.get(id)?.subject === 'string' ? byId.get(id)?.subject : subject,
    body: typeof byId.get(id)?.body === 'string' ? byId.get(id)?.body : body,
  })));
}));
adminRouter.put('/templates/:id', requirePermission('config'), asyncRoute(async (req, res) => {
  const id = decodeURIComponent(validateParams(z.object({ id: z.string().min(1).max(100) }).strict(), req).id);
  if (!DEFAULT_TEMPLATES.some(([templateId]) => templateId === id)) throw new HttpError(404, 'NOT_FOUND', 'The requested template was not found.');
  const body = validateBody(z.object({
    subject: z.string().trim().min(1).max(200).refine((value) => !/[\r\n]/.test(value), 'Subject cannot contain line breaks.'),
    body: z.string().min(1).max(5000),
  }).strict(), req);
  if ((id === 'Email Verification OTP' || id === 'Password Reset OTP') && !body.body.includes('{{code}}')) {
    throw new HttpError(400, 'INVALID', 'OTP templates must contain {{code}}.');
  }
  await models.EmailTemplate.updateOne({ id }, { $set: { ...body } }, { upsert: true });
  await writeAudit(req, 'Update email template', id, 'Template copy updated.');
  return res.status(204).end();
}));

export { initialMatrix, permissionKeys };
