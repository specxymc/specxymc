import express, { type RequestHandler } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import mongoose from 'mongoose';
import { config } from './config.js';
import { authRouter } from './routes/auth.routes.js';
import { adminRouter } from './routes/admin.routes.js';
import { bridgeRouter, webhookRouter } from './routes/bridge.routes.js';
import { errorHandler, HttpError } from './security.js';

const app = express();
app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');
app.use(helmet());
app.use(pinoHttp({
  redact: {
    paths: [
      'req.headers.authorization', 'req.headers.cookie', 'req.headers["set-cookie"]',
      'req.body.password', 'req.body.current', 'req.body.code', 'req.body.otp',
      'req.body.resetToken', 'req.body.bridgeToken', 'req.body.token',
      'res.headers["set-cookie"]',
    ],
    censor: '[REDACTED]',
  },
  genReqId: (req) => {
    const requestId = req.headers['x-request-id'];
    return typeof requestId === 'string' ? requestId.slice(0, 100) : randomUUID();
  },
}));

const originGuard: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin && !config.corsOrigins.includes(origin)) {
    return next(new HttpError(403, 'FORBIDDEN', 'Origin is not allowed.'));
  }
  return next();
};

app.use(originGuard);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || config.corsOrigins.includes(origin)),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-Requested-With'],
  maxAge: 600,
}));
app.use(cookieParser());

const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};
app.use('/api/auth', noStore);
app.use('/api/admin', noStore);

app.use('/api/webhooks', express.raw({ type: 'application/json', limit: '64kb' }), webhookRouter);
app.use(express.json({ limit: '64kb', strict: true }));
app.get('/api/health', async (_req, res) => {
  let database: 'up' | 'down' = 'down';
  try {
    await mongoose.connection.db?.admin().ping();
    database = mongoose.connection.readyState === 1 ? 'up' : 'down';
  } catch {
    database = 'down';
  }
  res.status(database === 'up' ? 200 : 503).json({
    status: database === 'up' ? 'ok' : 'unavailable',
    database,
    service: 'specxymc-central-api',
    timestamp: new Date().toISOString(),
  });
});
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api/bridge/v1', bridgeRouter);
app.use((_req, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'The requested resource was not found.' }));
app.use(errorHandler);

export { app };
