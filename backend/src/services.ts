import { google } from 'googleapis';
import nodemailer from 'nodemailer';
import { config } from './config.js';
import { models } from './models.js';
import { HttpError, htmlEscape, maskEmail, newToken, seal, unseal } from './security.js';

export const DEFAULT_TEMPLATES = [
  ['Welcome', 'Welcome to SpecxyMC', 'Hi {{name}}, welcome to SpecxyMC.'],
  ['Email Verification OTP', 'Verify your SpecxyMC email', 'Hi {{name}}, your verification code is {{code}}.'],
  ['Password Reset OTP', 'Reset your SpecxyMC password', 'Hi {{name}}, your password reset code is {{code}}.'],
  ['Account Approved', 'Your SpecxyMC account is approved', 'Hi {{name}}, your account has been approved.'],
  ['Account Rejected', 'Update about your SpecxyMC account', 'Hi {{name}}, {{message}}'],
  ['Ticket Reply', 'A reply to your SpecxyMC support ticket', 'Hi {{name}}, {{message}}'],
  ['Appeal Decision', 'Your SpecxyMC appeal was reviewed', 'Hi {{name}}, {{message}}'],
  ['Order Receipt', 'Your SpecxyMC order receipt', 'Hi {{name}}, {{message}}'],
] as const;

export interface MailVariables {
  name?: string;
  code?: string;
  message?: string;
}

function safeErrorType(error: unknown): string {
  return error instanceof Error ? error.name : 'UnknownError';
}

export async function audit(input: {
  channel: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  severity?: string;
  metadata?: string;
  status?: string;
}): Promise<void> {
  await models.AuditLog.create({
    ...input,
    severity: input.severity ?? 'Info',
    metadata: (input.metadata ?? '').slice(0, 500),
    status: input.status ?? 'Success',
    createdAt: new Date(),
  });
}

export async function enqueueMail(
  templateName: string,
  recipient: string,
  variables: MailVariables,
  options: {
    dedupeKey?: string;
    purpose?: string;
    challengeId?: string;
    expiresAt?: Date;
    subjectOverride?: string;
    bodyOverride?: string;
  } = {},
): Promise<void> {
  const dedupeKey = options.dedupeKey ?? newToken(18);
  const sealedPayload = seal(JSON.stringify({
    recipient,
    variables,
    ...(options.subjectOverride ? { subjectOverride: options.subjectOverride } : {}),
    ...(options.bodyOverride ? { bodyOverride: options.bodyOverride } : {}),
  }));
  await models.EmailOutbox.updateOne(
    { dedupeKey },
    {
      $setOnInsert: {
        dedupeKey,
        templateName,
        recipient,
        sealedPayload,
        purpose: options.purpose ?? 'notification',
        challengeId: options.challengeId,
        status: 'Pending',
        attempts: 0,
        nextAttemptAt: new Date(),
        expiresAt: options.expiresAt,
      },
    },
    { upsert: true },
  );
}

function renderCopy(template: string, values: MailVariables, html: boolean): string {
  return template.replace(/\{\{(name|code|message)\}\}/g, (_match, key: keyof MailVariables) => {
    const value = (key === 'name' ? values.name : key === 'code' ? values.code : values.message) ?? '';
    return html ? htmlEscape(value) : value;
  });
}

function encodeSubject(subject: string): string {
  const clean = subject.replace(/[\r\n]/g, ' ');
  return /^[\x20-\x7E]*$/.test(clean)
    ? clean
    : `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
}

function mimeBase64Url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url');
}

async function deliver(recipient: string, subject: string, text: string, html: string): Promise<void> {
  const from = `${config.MAIL_FROM_NAME} <${config.MAIL_FROM_EMAIL}>`;
  if (config.MAIL_PROVIDER === 'console') {
    console.info(JSON.stringify({ mail: 'accepted', recipient: maskEmail(recipient) }));
    return;
  }
  if (config.MAIL_PROVIDER === 'gmail_oauth') {
    if (!config.GMAIL_CLIENT_ID || !config.GMAIL_CLIENT_SECRET || !config.GMAIL_REFRESH_TOKEN) {
      throw new Error('Gmail OAuth delivery is not configured.');
    }
    const auth = new google.auth.OAuth2(config.GMAIL_CLIENT_ID, config.GMAIL_CLIENT_SECRET);
    auth.setCredentials({ refresh_token: config.GMAIL_REFRESH_TOKEN });
    const gmail = google.gmail({ version: 'v1', auth });
    const boundary = `specxy-${newToken(12)}`;
    const raw = [
      `From: ${from}`,
      `To: ${recipient}`,
      `Subject: ${encodeSubject(subject)}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      text,
      `--${boundary}`,
      'Content-Type: text/html; charset=utf-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      html,
      `--${boundary}--`,
    ].join('\r\n');
    await gmail.users.messages.send({ userId: 'me', requestBody: { raw: mimeBase64Url(raw) } });
    return;
  }
  if (!config.SMTP_USER || !config.SMTP_APP_PASSWORD) throw new Error('SMTP delivery is not configured.');
  const transporter = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    requireTLS: config.SMTP_PORT === 587,
    auth: { user: config.SMTP_USER, pass: config.SMTP_APP_PASSWORD },
    tls: { rejectUnauthorized: true },
  });
  await transporter.sendMail({ from, to: recipient, subject, text, html });
}

async function sendOutboxItem(item: Record<string, unknown> & { _id: unknown }): Promise<void> {
  if (item.purpose === 'otp') {
    const challenge = await models.OtpChallenge.findOne({
      challengeId: item.challengeId,
      consumedAt: null,
      expiresAt: { $gt: new Date() },
    }).lean();
    if (!challenge) {
      await models.EmailOutbox.updateOne({ _id: item._id }, { $set: { status: 'Failed', lockedAt: null, lastError: 'Challenge expired.' } });
      return;
    }
  }
  const payload = JSON.parse(unseal(String(item.sealedPayload))) as {
    recipient: string;
    variables: MailVariables;
    subjectOverride?: string;
    bodyOverride?: string;
  };
  const template = await models.EmailTemplate.findOne({ id: item.templateName }).lean();
  const fallback = DEFAULT_TEMPLATES.find(([name]) => name === item.templateName);
  if (!payload.subjectOverride && !payload.bodyOverride && !template && !fallback) {
    throw new Error('Email template is missing.');
  }
  const rawSubject = payload.subjectOverride
    ?? (typeof template?.subject === 'string' ? template.subject : fallback?.[1] ?? '');
  const rawBody = payload.bodyOverride
    ?? (typeof template?.body === 'string' ? template.body : fallback?.[2] ?? '');
  const subject = rawSubject.replace(/[\r\n]/g, ' ');
  const body = rawBody;
  const text = renderCopy(body, payload.variables, false);
  const html = `<div style="background:#100d18;color:#f7f4ff;padding:32px;font-family:Arial,sans-serif"><div style="max-width:560px;margin:auto;background:#1b1528;border:1px solid #6d28d9;border-radius:12px;padding:28px"><div style="color:#c4b5fd;font-weight:700;margin-bottom:20px">SpecxyMC Support</div><div style="white-space:pre-wrap;line-height:1.6">${renderCopy(body, payload.variables, true)}</div></div></div>`;
  await deliver(payload.recipient, subject, text, html);
  await models.EmailOutbox.updateOne({ _id: item._id }, { $set: { status: 'Delivered', lockedAt: null, sealedPayload: '' } });
  await audit({
    channel: 'Email & OTP',
    actor: 'support@specxy.net',
    role: 'System',
    action: String(item.templateName),
    target: maskEmail(payload.recipient),
    metadata: 'Accepted by mail provider.',
    status: 'Delivered',
  });
}

async function markOutboxFailure(item: Record<string, unknown> & { _id: unknown }): Promise<void> {
  const attempts = Number(item.attempts ?? 1);
  const expired = item.expiresAt instanceof Date && item.expiresAt.getTime() <= Date.now();
  const terminal = expired || attempts >= 8;
  const delay = Math.min(60 * 60_000, 2 ** Math.min(attempts, 10) * 1_000 + Math.random() * 1_000);
  await models.EmailOutbox.updateOne(
    { _id: item._id },
    {
      $set: {
        status: terminal ? 'Failed' : 'Retry',
        lockedAt: null,
        nextAttemptAt: new Date(Date.now() + delay),
        lastError: terminal ? 'Delivery failed.' : 'Transient delivery failure.',
        ...(terminal ? { sealedPayload: '' } : {}),
      },
    },
  );
  if (terminal) {
    await audit({
      channel: 'Email & OTP',
      actor: 'support@specxy.net',
      role: 'System',
      action: String(item.templateName),
      target: maskEmail(String(item.recipient)),
      severity: 'Warning',
      metadata: 'Mail provider rejected delivery.',
      status: 'Failed',
    });
  }
  if (config.NODE_ENV !== 'test') console.error('Outbox delivery failed; sensitive mail contents were not logged.');
}

export async function deliverOutboxBatch(limit = 10): Promise<void> {
  try {
    for (let index = 0; index < limit; index += 1) {
      const item = await models.EmailOutbox.findOneAndUpdate(
        {
          $or: [
            { status: { $in: ['Pending', 'Retry'] }, nextAttemptAt: { $lte: new Date() } },
            { status: 'Sending', lockedAt: { $lte: new Date(Date.now() - 5 * 60_000) } },
          ],
        },
        { $set: { status: 'Sending', lockedAt: new Date() }, $inc: { attempts: 1 } },
        { sort: { nextAttemptAt: 1 }, returnDocument: 'after' },
      );
      if (!item) return;
      try {
        await sendOutboxItem(item);
      } catch (error) {
        console.error(`Mail dispatch failed (${safeErrorType(error)}).`);
        try {
          await markOutboxFailure(item);
        } catch (failure) {
          console.error(`Outbox retry state could not be saved (${safeErrorType(failure)}).`);
        }
      }
    }
  } catch (error) {
    console.error(`Outbox batch stopped because the database operation failed (${safeErrorType(error)}).`);
  }
}

export function startOutboxWorker(): NodeJS.Timeout {
  const timer = setInterval(() => {
    void deliverOutboxBatch().catch((error: unknown) => {
      console.error(`Outbox worker failed (${safeErrorType(error)}).`);
    });
  }, 2_000);
  timer.unref();
  return timer;
}

export function deliveryUnavailable(): never {
  throw new HttpError(503, 'UNAVAILABLE', 'Email delivery is temporarily unavailable.');
}
