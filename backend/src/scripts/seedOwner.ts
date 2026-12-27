import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { config } from '../config.js';
import { models } from '../models.js';
import { DEFAULT_TEMPLATES } from '../services.js';
import { initialMatrix } from '../routes/admin.routes.js';
import { passwordSchema } from '../security.js';

const password = passwordSchema.parse(config.BOOTSTRAP_OWNER_PASSWORD);
if (!config.BOOTSTRAP_OWNER_EMAIL || !config.BOOTSTRAP_OWNER_NAME || !config.BOOTSTRAP_OWNER_USERNAME) {
  throw new Error('BOOTSTRAP_OWNER_EMAIL, BOOTSTRAP_OWNER_NAME, and BOOTSTRAP_OWNER_USERNAME are required.');
}
await mongoose.connect(config.MONGODB_URI);
await models.RoleMatrix.updateOne({ key: 'current' }, { $set: { matrix: initialMatrix } }, { upsert: true });
for (const [id, subject, body] of DEFAULT_TEMPLATES) {
  await models.EmailTemplate.updateOne({ id }, { $setOnInsert: { id, subject, body } }, { upsert: true });
}
await models.SiteConfig.updateOne(
  { key: 'global' },
  { $setOnInsert: {
    key: 'global',
    links: {
      Home: 'https://specxy.net', Store: 'https://store.specxy.net', Map: 'https://map.specxy.net',
      Support: 'https://support.specxy.net', Staff: 'https://staff.specxy.net', Logs: 'https://logs.specxy.net',
    },
    maintenance: false, banner: '', rules: '', faq: '',
  } },
  { upsert: true },
);
const emailKey = config.BOOTSTRAP_OWNER_EMAIL.trim().toLowerCase();
const usernameKey = config.BOOTSTRAP_OWNER_USERNAME.toLowerCase();
const existing = await models.User.findOne({ $or: [{ emailKey }, { usernameKey }] });
if (!existing) {
  await models.User.create({
    name: config.BOOTSTRAP_OWNER_NAME.trim(),
    username: config.BOOTSTRAP_OWNER_USERNAME,
    usernameKey,
    email: emailKey,
    emailKey,
    passwordHash: await bcrypt.hash(password, 12),
    role: 'Owner',
    status: 'Active',
    verifiedAt: new Date(),
    twoFactor: true,
    notifications: true,
    failedLoginCount: 0,
  });
}
await mongoose.disconnect();
console.info(existing ? 'Owner already exists; defaults are synchronized.' : 'Owner account seeded.');
