import { afterAll, beforeAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.OTP_HMAC_SECRET = 'test-only-hmac-key-material-at-least-32-bytes';
process.env.MAIL_PROVIDER = 'console';
process.env.RAZORPAY_KEY_ID = '';
process.env.RAZORPAY_KEY_SECRET = '';
process.env.RAZORPAY_WEBHOOK_SECRET = '';

let server: MongoMemoryServer | undefined;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  process.env.MONGODB_URI = server.getUri('specxymc-test');
  const mongoose = (await import('mongoose')).default;
  await mongoose.connect(process.env.MONGODB_URI);
  const { models } = await import('../src/models.js');
  await Promise.all(Object.values(models).map((model) => model.createIndexes()));
}, 60_000);

afterAll(async () => {
  const mongoose = (await import('mongoose')).default;
  await mongoose.disconnect();
  if (server) await server.stop();
}, 60_000);
