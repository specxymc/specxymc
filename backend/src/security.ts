import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { config } from './config.js';
import { models } from './models.js';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export interface Actor {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
  twoFactor: boolean;
  notifications: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    actor?: Actor;
    sessionId?: string;
    sessionDeviceId?: string;
    rawBody?: Buffer;
  }
}

export const invalid = (message = 'Request is invalid.'): never => {
  throw new HttpError(400, 'INVALID', message);
};

export const notFound = (): never => {
  throw new HttpError(404, 'NOT_FOUND', 'The requested resource was not found.');
};

export const hash = (value: string): string => createHash('sha256').update(value).digest('hex');
export const newToken = (bytes = 32): string => randomBytes(bytes).toString('base64url');
export const otpCode = (): string => randomInt(0, 1_000_000).toString().padStart(6, '0');
export const otpDigest = (challengeId: string, purpose: string, email: string, code: string): string =>
  createHmac('sha256', config.OTP_HMAC_SECRET).update(`${challengeId}\0${purpose}\0${email}\0${code}`).digest('hex');

export function constantTimeEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left, 'hex');
  const rightBytes = Buffer.from(right, 'hex');
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

const encryptionKey = createHash('sha256').update(config.OTP_HMAC_SECRET).digest();
export function seal(plainText: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv, { authTagLength: 16 });
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  return `${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function unseal(sealed: string): string {
  const [iv, authTag, payload] = sealed.split('.');
  if (!iv || !authTag || !payload) throw new Error('Encrypted payload is malformed.');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey,
    Buffer.from(iv, 'base64url'),
    { authTagLength: 16 },
  );
  decipher.setAuthTag(Buffer.from(authTag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(payload, 'base64url')), decipher.final()]).toString('utf8');
}

export function maskEmail(email: string): string {
  const [name = '', domain = ''] = email.split('@');
  return `${name.slice(0, 1)}***@${domain}`;
}

export function htmlEscape(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return char;
    }
  });
}

export const passwordSchema = z.string().min(10).max(128)
  .regex(/[a-z]/, 'Password must include a lowercase letter.')
  .regex(/[A-Z]/, 'Password must include an uppercase letter.')
  .regex(/[0-9]/, 'Password must include a digit.');

export const idSchema = z.string().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/);

export const asyncRoute = (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { void handler(req, res, next).catch(next); };

export const csrfOrigin: RequestHandler = (req, _res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin && !config.corsOrigins.includes(origin)) {
    return next(new HttpError(403, 'FORBIDDEN', 'Origin is not allowed.'));
  }
  if (req.get('x-requested-with') !== 'SpecxyAdmin') {
    return next(new HttpError(403, 'FORBIDDEN', 'Request header is required.'));
  }
  return next();
};

export const authenticate: RequestHandler = asyncRoute(async (req, _res, next) => {
  const rawToken = req.cookies.specxy_session;
  if (typeof rawToken !== 'string' || rawToken.length < 32) {
    throw new HttpError(401, 'SESSION_EXPIRED', 'Your session has expired.');
  }
  const session = await models.Session.findOne({
    tokenHash: hash(rawToken),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session) throw new HttpError(401, 'SESSION_EXPIRED', 'Your session has expired.');
  const user = await models.User.findOne({ _id: session.userId, status: 'Active' }).lean();
  if (!user) throw new HttpError(401, 'SESSION_EXPIRED', 'Your session has expired.');
  req.actor = {
    id: String(user._id),
    name: String(user.name),
    username: String(user.username),
    email: String(user.email),
    role: String(user.role),
    twoFactor: Boolean(user.twoFactor),
    notifications: user.notifications !== false,
  };
  req.sessionId = String(session._id);
  req.sessionDeviceId = String(session.deviceId);
  next();
});

export function requirePermission(permission: string): RequestHandler {
  return asyncRoute(async (req, _res, next) => {
    const actor = req.actor;
    if (!actor) throw new HttpError(401, 'SESSION_EXPIRED', 'Your session has expired.');
    if (actor.role === 'Owner') return next();
    const row = await models.RoleMatrix.findOne({ key: 'current' }).lean();
    const matrix = row?.matrix as Record<string, unknown> | undefined;
    const rolePermissions = matrix?.[actor.role];
    if (!Array.isArray(rolePermissions) || !rolePermissions.includes(permission)) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to perform this action.');
    }
    next();
  });
}

export function validateBody<T>(schema: z.ZodType<T>, req: Request): T {
  const result = schema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, 'INVALID', 'Request body is invalid.');
  return result.data;
}

export function validateParams<T>(schema: z.ZodType<T>, req: Request): T {
  const result = schema.safeParse(req.params);
  if (!result.success) throw new HttpError(400, 'INVALID', 'Request parameters are invalid.');
  return result.data;
}

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (res.headersSent) return;
  const duplicate = error instanceof mongoose.mongo.MongoServerError && error.code === 11000;
  const malformedJson = error instanceof SyntaxError && 'status' in error && error.status === 400;
  const known = error instanceof HttpError
    ? error
    : duplicate
      ? new HttpError(409, 'CONFLICT', 'A record with those details already exists.')
      : malformedJson
        ? new HttpError(400, 'INVALID', 'Request body is not valid JSON.')
        : undefined;
  if (!known) {
    const errorType = error instanceof Error ? error.name : 'UnknownError';
    req.log.error({ errorType }, 'request failed');
  }
  if (known?.status === 429 && known.retryAfter) res.setHeader('Retry-After', String(known.retryAfter));
  const status = known?.status ?? 503;
  res.status(status).json({
    code: known?.code ?? 'UNAVAILABLE',
    message: known?.message ?? 'The service is temporarily unavailable.',
    ...(known?.retryAfter ? { retryAfter: known.retryAfter } : {}),
  });
}

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: config.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export function issueCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie('specxy_session', token, cookieOptions(Math.max(0, expiresAt.getTime() - Date.now())));
}

export function clearCookie(res: Response): void {
  res.clearCookie('specxy_session', { ...cookieOptions(0), expires: new Date(0) });
}

export const requestedWith = 'SpecxyAdmin';
