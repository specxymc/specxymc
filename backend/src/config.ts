import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/specxymc'),
  CORS_ORIGINS: z.string().default('https://admin.specxy.net,https://store.specxy.net'),
  TRUST_PROXY: z.string().regex(/^(true|false|\d+)$/).default('1'),
  COOKIE_DOMAIN: z.string().default(''),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  SESSION_REMEMBER_DAYS: z.coerce.number().int().min(1).max(30).default(14),
  OTP_HMAC_SECRET: z.string().min(32, 'OTP_HMAC_SECRET must contain at least 32 characters'),
  MAIL_PROVIDER: z.enum(['gmail_oauth', 'smtp', 'console']).default('console'),
  MAIL_FROM_NAME: z.string().min(1).default('SpecxyMC Support'),
  MAIL_FROM_EMAIL: z.string().email().default('support@specxy.net'),
  GMAIL_CLIENT_ID: z.string().default(''),
  GMAIL_CLIENT_SECRET: z.string().default(''),
  GMAIL_REFRESH_TOKEN: z.string().default(''),
  SMTP_HOST: z.string().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().refine((value) => value === 465 || value === 587).default(465),
  SMTP_USER: z.string().default(''),
  SMTP_APP_PASSWORD: z.string().default(''),
  MAP_HEALTH_URL: z.string().url().default('https://map.specxy.net/health'),
  RAZORPAY_KEY_ID: z.string().default(''),
  RAZORPAY_KEY_SECRET: z.string().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(''),
  BOOTSTRAP_OWNER_EMAIL: z.string().default(''),
  BOOTSTRAP_OWNER_NAME: z.string().default(''),
  BOOTSTRAP_OWNER_USERNAME: z.string().default(''),
  BOOTSTRAP_OWNER_PASSWORD: z.string().default(''),
});

const parsed = schema.parse(process.env);
if (parsed.NODE_ENV === 'production' && parsed.MAIL_PROVIDER === 'console') {
  throw new Error('MAIL_PROVIDER=console is not permitted in production');
}
if (parsed.NODE_ENV === 'production' && parsed.OTP_HMAC_SECRET === 'replace-with-at-least-32-random-bytes') {
  throw new Error('Configure a unique OTP_HMAC_SECRET in production');
}
if (parsed.COOKIE_DOMAIN.trim()) throw new Error('Session cookies are host-only; COOKIE_DOMAIN must be empty.');
if (parsed.MAIL_PROVIDER === 'gmail_oauth'
  && (!parsed.GMAIL_CLIENT_ID || !parsed.GMAIL_CLIENT_SECRET || !parsed.GMAIL_REFRESH_TOKEN)) {
  throw new Error('Configure Gmail OAuth credentials when MAIL_PROVIDER=gmail_oauth.');
}
if (parsed.MAIL_PROVIDER === 'smtp' && (!parsed.SMTP_USER || !parsed.SMTP_APP_PASSWORD)) {
  throw new Error('Configure SMTP credentials when MAIL_PROVIDER=smtp.');
}

const origins = parsed.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean);
if (origins.includes('*')) throw new Error('CORS_ORIGINS must not contain a wildcard');

export const config = {
  ...parsed,
  corsOrigins: [...new Set([
    ...origins,
    ...(parsed.NODE_ENV === 'development' || parsed.NODE_ENV === 'test'
      ? ['http://localhost:5173', 'http://localhost:4173']
      : []),
  ])],
  trustProxy: parsed.TRUST_PROXY === 'true' ? true : parsed.TRUST_PROXY === 'false' ? false : Number(parsed.TRUST_PROXY),
};
