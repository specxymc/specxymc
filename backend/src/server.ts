import mongoose from 'mongoose';
import { app } from './app.js';
import { config } from './config.js';
import { models } from './models.js';
import { startOutboxWorker } from './services.js';

await mongoose.connect(config.MONGODB_URI, {
  serverSelectionTimeoutMS: 10_000,
  autoIndex: config.NODE_ENV !== 'production',
});
await Promise.all(Object.values(models).map((model) => model.createIndexes()));

const outboxTimer = startOutboxWorker();
const server = app.listen(config.PORT, () => {
  console.info(`SpecxyMC API listening on port ${config.PORT}.`);
});

let closing = false;
async function shutdown(signal: string): Promise<void> {
  if (closing) return;
  closing = true;
  console.info(`Received ${signal}; shutting down.`);
  clearInterval(outboxTimer);
  const timeout = setTimeout(() => {
    console.error('Graceful shutdown timed out.');
    process.exitCode = 1;
    server.closeAllConnections();
  }, 10_000).unref();
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  await mongoose.disconnect();
  clearTimeout(timeout);
  process.exitCode = 0;
}

process.on('SIGINT', () => {
  void shutdown('SIGINT').catch(() => {
    console.error('Graceful shutdown failed.');
    process.exitCode = 1;
  });
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM').catch(() => {
    console.error('Graceful shutdown failed.');
    process.exitCode = 1;
  });
});
