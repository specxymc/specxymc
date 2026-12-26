import mongoose from 'mongoose';
import { config } from '../config.js';
import { models } from '../models.js';
import { hash, newToken } from '../security.js';

await mongoose.connect(config.MONGODB_URI);
const code = newToken(24);
await models.InviteCode.create({
  codeHash: hash(code),
  scope: 'staff',
  usesRemaining: 1,
  expiresAt: new Date(Date.now() + 30 * 86_400_000),
  createdBy: 'CLI',
});
await mongoose.disconnect();
console.info(`Single-use staff invite (shown once): ${code}`);
