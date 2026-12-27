import mongoose, { Schema, type Model } from 'mongoose';

type RecordData = Record<string, unknown>;

const definitions: Record<string, Record<string, unknown>> = {
  User: {
    name: String, username: String, usernameKey: String, email: String, emailKey: String,
    passwordHash: String, role: String, status: String, verifiedAt: Date, twoFactor: Boolean,
    notifications: Boolean, failedLoginCount: Number, lockedUntil: Date,
  },
  Session: {
    userId: Schema.Types.ObjectId, tokenHash: String, deviceId: String, agent: String, expiresAt: Date, revokedAt: Date,
  },
  OtpChallenge: {
    challengeId: String, purpose: String, userId: Schema.Types.ObjectId, email: String, digest: String,
    sealedPayload: String, remember: Boolean, attempts: Number, expiresAt: Date, resendAt: Date, consumedAt: Date,
  },
  ResetGrant: { userId: Schema.Types.ObjectId, tokenHash: String, expiresAt: Date, consumedAt: Date },
  InviteCode: { codeHash: String, scope: String, usesRemaining: Number, expiresAt: Date, createdBy: String },
  RoleMatrix: { key: String, matrix: Schema.Types.Mixed },
  Player: {
    uuid: String, username: String, usernameKey: String, edition: String, rank: String, realm: String,
    balance: Number, alts: [String], notes: [String], lastSeen: Date, online: Boolean,
  },
  Punishment: {
    playerId: String, username: String, action: String, hours: Number, reason: String,
    actor: String, status: String, expiresAt: Date, realmId: Schema.Types.ObjectId,
  },
  Product: { title: String, category: String, pricePaise: Number, discount: Number, commands: String, perks: String, active: Boolean },
  Coupon: {
    code: String, codeKey: String, kind: String, discount: Number, minimum: Number, expiry: String,
    discountPaise: Number, minimumPaise: Number, limit: Number, used: Number, active: Boolean,
  },
  Order: {
    username: String, userId: Schema.Types.ObjectId, product: String, productId: Schema.Types.ObjectId,
    totalPaise: Number, created: Date, payment: String, paymentId: String, delivery: String,
    refund: String, deliveries: Number, razorpayOrderId: String, deliveryLease: String,
    deliveryLeaseAt: Date, realmId: Schema.Types.ObjectId,
  },
  Ticket: {
    username: String, email: String, subject: String, category: String, priority: String,
    status: String, assignee: String, messages: [Schema.Types.Mixed], updatedAt: Date,
  },
  Appeal: {
    username: String, email: String, punishmentId: Schema.Types.ObjectId, context: String,
    statement: String, evidence: String, status: String, reply: String,
  },
  StaffMember: {
    name: String, username: String, role: String, joined: String, bio: String, socials: String,
    active: Boolean, contributions: [Schema.Types.Mixed],
  },
  Announcement: { title: String, tags: String, body: String, pinned: Boolean, published: Boolean },
  Changelog: { version: String, added: String, improved: String, fixed: String, removed: String, published: Boolean },
  Realm: {
    name: String, version: String, capacity: Number, players: Number, tps: Number, cpu: Number,
    ram: Number, uptime: String, status: String, bridgeTokenHash: String, metricsAt: Date,
    maintenanceOp: String, maintenanceOpAt: Date,
  },
  BridgeCommand: {
    realmId: Schema.Types.ObjectId, kind: String, args: Schema.Types.Mixed, status: String,
    createdAt: Date, leaseUntil: Date, attempts: Number, orderId: Schema.Types.ObjectId, result: String,
  },
  AuditLog: {
    channel: String, actor: String, role: String, action: String, target: String, severity: String,
    metadata: String, status: String, createdAt: Date,
  },
  EmailTemplate: { id: String, subject: String, body: String },
  EmailOutbox: {
    dedupeKey: String, templateName: String, recipient: String, sealedPayload: String, purpose: String,
    challengeId: String, status: String, attempts: Number, nextAttemptAt: Date, expiresAt: Date, lastError: String, lockedAt: Date,
  },
  SiteConfig: {
    key: String, links: Schema.Types.Mixed, maintenance: Boolean, banner: String, rules: String, faq: String,
  },
  WebhookEvent: { eventId: String, type: String, receivedAt: Date },
  Approval: { userId: Schema.Types.ObjectId, email: String, name: String, username: String, verified: Date, status: String, role: String, reason: String },
  RateLimitBucket: { key: String, count: Number, resetAt: Date },
};

const definitionMap = new Map(Object.entries(definitions));

const indexers = new Map<string, (schema: Schema<RecordData>) => void>([
  ['User', (schema) => {
    schema.index({ emailKey: 1 }, { unique: true, sparse: true });
    schema.index({ usernameKey: 1 }, { unique: true, sparse: true });
  }],
  ['Session', (schema) => {
    schema.index({ tokenHash: 1 }, { unique: true, sparse: true });
    schema.index({ deviceId: 1 }, { unique: true, sparse: true });
    schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  }],
  ['OtpChallenge', (schema) => {
    schema.index({ challengeId: 1 }, { unique: true, sparse: true });
    schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  }],
  ['ResetGrant', (schema) => schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })],
  ['RoleMatrix', (schema) => schema.index({ key: 1 }, { unique: true, sparse: true })],
  ['Player', (schema) => {
    schema.index({ uuid: 1 }, { unique: true, sparse: true });
    schema.index({ usernameKey: 1 }, { unique: true, sparse: true });
  }],
  ['Coupon', (schema) => schema.index({ codeKey: 1 }, { unique: true, sparse: true })],
  ['Changelog', (schema) => schema.index({ version: 1 }, { unique: true, sparse: true })],
  ['EmailTemplate', (schema) => schema.index({ id: 1 }, { unique: true, sparse: true })],
  ['EmailOutbox', (schema) => {
    schema.index({ dedupeKey: 1 }, { unique: true, sparse: true });
    schema.index({ status: 1, nextAttemptAt: 1 });
  }],
  ['SiteConfig', (schema) => schema.index({ key: 1 }, { unique: true, sparse: true })],
  ['WebhookEvent', (schema) => schema.index({ eventId: 1 }, { unique: true, sparse: true })],
  ['InviteCode', (schema) => schema.index({ codeHash: 1 }, { unique: true, sparse: true })],
  ['RateLimitBucket', (schema) => {
    schema.index({ key: 1 }, { unique: true });
    schema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });
  }],
  ['BridgeCommand', (schema) => schema.index({ realmId: 1, status: 1, createdAt: 1 })],
  ['Punishment', (schema) => schema.index({ playerId: 1, status: 1, action: 1 })],
]);

function createModel(name: string): Model<RecordData> {
  if (mongoose.modelNames().includes(name)) return mongoose.model<RecordData>(name);
  const schema = new Schema<RecordData>(
    definitionMap.get(name) ?? {},
    { timestamps: true, strict: true, versionKey: false },
  );
  indexers.get(name)?.(schema);
  return mongoose.model<RecordData>(name, schema);
}

export const models = {
  User: createModel('User'),
  Session: createModel('Session'),
  OtpChallenge: createModel('OtpChallenge'),
  ResetGrant: createModel('ResetGrant'),
  InviteCode: createModel('InviteCode'),
  RoleMatrix: createModel('RoleMatrix'),
  Player: createModel('Player'),
  Punishment: createModel('Punishment'),
  Product: createModel('Product'),
  Coupon: createModel('Coupon'),
  Order: createModel('Order'),
  Ticket: createModel('Ticket'),
  Appeal: createModel('Appeal'),
  StaffMember: createModel('StaffMember'),
  Announcement: createModel('Announcement'),
  Changelog: createModel('Changelog'),
  Realm: createModel('Realm'),
  BridgeCommand: createModel('BridgeCommand'),
  AuditLog: createModel('AuditLog'),
  EmailTemplate: createModel('EmailTemplate'),
  EmailOutbox: createModel('EmailOutbox'),
  SiteConfig: createModel('SiteConfig'),
  WebhookEvent: createModel('WebhookEvent'),
  Approval: createModel('Approval'),
  RateLimitBucket: createModel('RateLimitBucket'),
};
