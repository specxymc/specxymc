import mongoose from 'mongoose';
import { config } from '../config.js';
import { models } from '../models.js';
import { hash, newToken } from '../security.js';

const realmId = process.argv[2];
if (!realmId || !mongoose.isValidObjectId(realmId)) throw new Error('Usage: npm run bridge:token -- <realmId>');
await mongoose.connect(config.MONGODB_URI);
const token = newToken(32);
const realm = await models.Realm.findByIdAndUpdate(
  realmId,
  { $set: { bridgeTokenHash: hash(token) } },
  { returnDocument: 'after' },
);
await mongoose.disconnect();
if (!realm) throw new Error('Realm was not found.');
console.info(`Bridge token (shown once): ${token}`);
