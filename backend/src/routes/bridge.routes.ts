import { Router, type Request, type RequestHandler } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import { config } from '../config.js';
import { models } from '../models.js';
import { audit } from '../services.js';
import { asyncRoute, hash, HttpError, validateBody, validateParams } from '../security.js';

export const bridgeRouter = Router();
export const webhookRouter = Router();

type BridgeRequest = Request & {
  realm?: Record<string, unknown>;
};

const bridgeAuth: RequestHandler = asyncRoute(async (req, _res, next) => {
  const header = req.get('authorization') ?? '';
  const match = /^Bearer ([A-Za-z0-9_-]{32,100})$/.exec(header);
  const token = match?.[1];
  if (!token) throw new HttpError(401, 'SESSION_EXPIRED', 'Bridge authentication failed.');
  const realm = await models.Realm.findOne({ bridgeTokenHash: hash(token) }).lean();
  if (!realm) throw new HttpError(401, 'SESSION_EXPIRED', 'Bridge authentication failed.');
  (req as BridgeRequest).realm = realm;
  next();
});

function realmFrom(req: Request): Record<string, unknown> {
  const realm = (req as BridgeRequest).realm;
  if (!realm) throw new HttpError(401, 'SESSION_EXPIRED', 'Bridge authentication failed.');
  return realm;
}

async function consumeBridgeEventRate(key: string): Promise<void> {
  const now = new Date();
  const bucket = await models.RateLimitBucket.findOneAndUpdate(
    { key, resetAt: { $gt: now }, count: { $lt: 60 } },
    { $inc: { count: 1 } },
    { returnDocument: 'after' },
  );
  if (bucket) return;
  const current = await models.RateLimitBucket.findOne({ key }).lean();
  if (current && new Date(String(current.resetAt)).getTime() > Date.now()) {
    const retryAfter = Math.max(1, Math.ceil((new Date(String(current.resetAt)).getTime() - Date.now()) / 1000));
    throw new HttpError(429, 'RATE_LIMIT', 'Bridge event rate limit exceeded.', retryAfter);
  }
  await models.RateLimitBucket.updateOne(
    { key },
    { $set: { count: 1, resetAt: new Date(Date.now() + 60_000) } },
    { upsert: true },
  );
}

const username = z.string().regex(/^[A-Za-z0-9_]{3,16}$/);
const uuid = z.string().uuid();

bridgeRouter.use(bridgeAuth);

bridgeRouter.post('/heartbeat', asyncRoute(async (req, res) => {
  const realm = realmFrom(req);
  const body = validateBody(z.object({
    version: z.string().max(40),
    players: z.array(z.object({ uuid, username, edition: z.enum(['Java', 'Bedrock']) }).strict()).max(1000),
    playerCount: z.number().int().min(0).max(100_000),
    capacity: z.number().int().min(1).max(100_000),
    tps: z.number().min(0).max(20),
    cpu: z.number().min(0).max(100),
    ram: z.number().min(0).max(100),
    uptime: z.string().max(80),
    status: z.enum(['Online', 'Offline', 'Maintenance']),
  }).strict(), req);
  await models.Realm.updateOne(
    { _id: realm._id },
    { $set: {
      version: body.version, players: body.playerCount, capacity: body.capacity,
      tps: body.tps, cpu: body.cpu, ram: body.ram, uptime: body.uptime,
      status: body.status, metricsAt: new Date(),
    } },
  );
  const currentIds = body.players.map((player) => player.uuid);
  await models.Player.updateMany(
    { realm: realm.name, online: true, uuid: { $nin: currentIds } },
    { $set: { online: false, realm: 'Offline' } },
  );
  for (const player of body.players) {
    await models.Player.updateOne(
      { uuid: player.uuid },
      {
        $set: {
          uuid: player.uuid,
          username: player.username,
          usernameKey: player.username.toLowerCase(),
          edition: player.edition,
          realm: realm.name,
          lastSeen: new Date(),
          online: true,
        },
        $setOnInsert: { rank: 'Player', balance: 0, alts: [], notes: [] },
      },
      { upsert: true },
    );
  }
  return res.status(204).end();
}));

bridgeRouter.post('/commands/poll', asyncRoute(async (req, res) => {
  const realm = realmFrom(req);
  const { limit } = validateBody(z.object({ limit: z.number().int().min(1).max(25).default(10) }).strict(), req);
  const leased: Array<Record<string, unknown>> = [];
  for (let index = 0; index < limit; index += 1) {
    const command = await models.BridgeCommand.findOneAndUpdate(
      {
        realmId: realm._id,
        $or: [
          { status: 'Pending' },
          { status: 'Leased', leaseUntil: { $lte: new Date() }, kind: { $ne: 'maintenance' } },
        ],
      },
      { $set: { status: 'Leased', leaseUntil: new Date(Date.now() + 60_000) }, $inc: { attempts: 1 } },
      { sort: { createdAt: 1 }, returnDocument: 'after' },
    ).lean();
    if (!command) break;
    leased.push({
      id: String(command._id),
      kind: command.kind,
      args: command.args,
      leaseUntil: new Date(String(command.leaseUntil)).toISOString(),
    });
  }
  return res.json(leased);
}));

bridgeRouter.post('/commands/:id/ack', asyncRoute(async (req, res) => {
  const realm = realmFrom(req);
  const { id } = validateParams(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }).strict(), req);
  const body = validateBody(z.object({
    status: z.enum(['Executed', 'Failed']),
    result: z.string().max(500).default(''),
  }).strict(), req);
  const command = await models.BridgeCommand.findOneAndUpdate(
    { _id: new mongoose.Types.ObjectId(id), realmId: realm._id, status: 'Leased', leaseUntil: { $gt: new Date() } },
    { $set: { status: body.status, result: body.result.replace(/[\r\n]/g, ' ').slice(0, 500) } },
    { returnDocument: 'after' },
  );
  if (!command) throw new HttpError(404, 'NOT_FOUND', 'The leased command was not found.');
  if (command.orderId) {
    await models.Order.updateOne(
      { _id: command.orderId, delivery: 'Waiting' },
      { $set: { delivery: body.status === 'Executed' ? 'Delivered' : 'Failed', deliveryLease: null, deliveryLeaseAt: null } },
    );
  }
  if (command.kind === 'maintenance' && command.args && typeof command.args === 'object') {
    const args = command.args as Record<string, unknown>;
    if (typeof args.operationId === 'string' && typeof args.enabled === 'boolean') {
      const realmStatus = body.status === 'Executed'
        ? args.enabled ? 'Maintenance' : 'Online'
        : String(realmFrom(req).status);
      await models.Realm.updateOne(
        { _id: realm._id, maintenanceOp: args.operationId },
        { $set: { status: realmStatus, maintenanceOp: null, maintenanceOpAt: null } },
      );
    }
  }
  await audit({
    channel: 'Server events',
    actor: String(realm.name),
    role: 'System',
    action: 'Command acknowledgement',
    target: id,
    severity: body.status === 'Failed' ? 'Warning' : 'Info',
    metadata: `Command ${body.status.toLowerCase()}.`,
    status: body.status,
  });
  return res.status(204).end();
}));

bridgeRouter.post('/events', asyncRoute(async (req, res) => {
  const realm = realmFrom(req);
  const body = validateBody(z.object({
    type: z.enum(['start', 'stop', 'crash', 'plugin_alert']),
    message: z.string().trim().min(1).max(1000),
  }).strict(), req);
  await consumeBridgeEventRate(`bridge-event:${String(realm._id)}:${req.ip}`);
  await audit({
    channel: 'Server events',
    actor: String(realm.name),
    role: 'System',
    action: body.type,
    target: String(realm.name),
    severity: body.type === 'crash' || body.type === 'plugin_alert' ? 'Warning' : 'Info',
    metadata: body.message.replace(/[\r\n]/g, ' ').slice(0, 500),
  });
  return res.status(204).end();
}));

function signatureMatches(rawBody: Buffer, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const supplied = Buffer.from(signature, 'hex');
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

webhookRouter.post('/razorpay', asyncRoute(async (req, res) => {
  if (!config.RAZORPAY_WEBHOOK_SECRET || !config.RAZORPAY_KEY_ID || !config.RAZORPAY_KEY_SECRET) {
    throw new HttpError(503, 'UNAVAILABLE', 'Razorpay webhooks are not configured.');
  }
  if (!Buffer.isBuffer(req.body)) throw new HttpError(400, 'INVALID', 'Raw webhook body is required.');
  const signature = req.get('x-razorpay-signature') ?? '';
  if (!signatureMatches(req.body, signature, config.RAZORPAY_WEBHOOK_SECRET)) {
    throw new HttpError(403, 'FORBIDDEN', 'Webhook signature is invalid.');
  }
  const eventId = req.get('x-razorpay-event-id');
  if (!eventId || eventId.length > 200) throw new HttpError(400, 'INVALID', 'Webhook event identifier is invalid.');
  let body: {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string } } };
  };
  try {
    body = JSON.parse(req.body.toString('utf8')) as typeof body;
  } catch (error) {
    if (error instanceof SyntaxError) throw new HttpError(400, 'INVALID', 'Webhook body is not valid JSON.');
    throw error;
  }
  try {
    await models.WebhookEvent.create({ eventId, type: body.event ?? 'unknown', receivedAt: new Date() });
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) return res.status(204).end();
    throw error;
  }
  const payment = body.payload?.payment?.entity;
  if (payment?.id && payment.status === 'captured') {
    const order = await models.Order.findOneAndUpdate(
      { $or: [{ paymentId: payment.id }, { razorpayOrderId: payment.order_id }], payment: { $ne: 'Verified' } },
      { $set: { payment: 'Verified', paymentId: payment.id } },
      { returnDocument: 'after' },
    );
    if (order) await audit({
      channel: 'Store delivery', actor: 'Razorpay', role: 'System', action: 'Payment captured',
      target: String(order._id), metadata: 'Payment verified by signed webhook.',
    });
  }
  return res.status(204).end();
}));
