import { ApiError } from './api'
import { uid, digest, time } from './mockSeed'
import type { Database, Account } from '@/types/api.types'
import type { Challenge } from '@/types/admin.types'
import { sender } from '@/utils/constants'
export function fail(message: string, code = 'INVALID', retryAfter = 0): never {
  throw new ApiError({ message, code, retryAfter })
}
export function emailLog(db: Database, email: string, action: string) {
  db.logs.unshift({
    channel: 'Email & OTP',
    id: uid(),
    actor: sender,
    role: 'System',
    action,
    target: email[0] + '***@' + email.split('@')[1],
    created: time(),
    severity: 'Info',
    metadata: 'Simulated delivery',
    status: 'Delivered',
  })
}
const sessionKey = 'specxy.session'
export function sessionId() {
  return sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey)
}
function clear() {
  localStorage.removeItem(sessionKey)
  sessionStorage.removeItem(sessionKey)
}
function start(db: Database, user: Account, remember: boolean) {
  if (user.state !== 'active') return { status: user.state }
  const id = uid()
  clear()
  ;(remember ? localStorage : sessionStorage).setItem(sessionKey, id)
  db.sessions.push({
    id,
    device: uid(),
    email: user.email,
    created: time(),
    agent: navigator.userAgent,
    remember,
  })
  return { status: 'active' }
}
export async function password(db: Database, user: Account, value: string) {
  user.salt = uid()
  user.hash = await digest(value, user.salt)
  db.sessions = db.sessions.filter((s) => s.email !== user.email)
  db.resets = db.resets.filter((s) => s.email !== user.email)
  db.challenges = db.challenges.filter((s) => s.email !== user.email)
  delete db.attempts[user.email]
}
async function challenge(
  db: Database,
  email: string,
  purpose: Database['challenges'][number]['purpose'],
  remember = false,
) {
  const previous = db.challenges.find((c) => c.email === email && c.purpose === purpose)
  if (previous && previous.resendAt > Date.now())
    fail(
      'Please wait before requesting a new code.',
      'RATE_LIMIT',
      Math.ceil((previous.resendAt - Date.now()) / 1000),
    )
  const code = (crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).toString().padStart(6, '0')
  const info: Challenge = {
    challengeId: uid(),
    email,
    expires: Date.now() + 300000,
    resendAt: Date.now() + 30000,
  }
  db.challenges = db.challenges.filter((c) => c !== previous && c.expires > Date.now())
  db.challenges.push({
    ...info,
    purpose,
    tries: 0,
    remember,
    hash: await digest(code, info.challengeId),
  })
  const exists = db.accounts.some((a) => a.email === email)
  if (exists)
    emailLog(
      db,
      email,
      purpose === 'reset'
        ? 'Password Reset OTP'
        : purpose === 'login'
          ? 'Login OTP'
          : 'Email Verification OTP',
    )
  return { ...info, demoCode: exists ? code : undefined }
}
export async function authenticate(db: Database, path: string, input: object, current?: Account) {
  const b = input as Record<string, string>
  const email = b.email?.trim().toLowerCase()
  const user = db.accounts.find((a) => a.email === email)
  if (path === 'me') {
    if (!current || current.state !== 'active') return null
    const { name, username, email, role, twoFactor, notifications } = current
    return {
      user: { name, username, email, role, twoFactor, notifications },
      permissions: db.roles[role],
      config: db.config,
      devices: db.sessions
        .filter((s) => s.email === email)
        .map((s) => ({
          id: s.device,
          created: s.created,
          agent: s.agent,
          current: s.id === sessionId(),
        })),
    }
  }
  if (path === 'logout') {
    db.sessions = db.sessions.filter((s) => s.id !== sessionId())
    clear()
    return
  }
  if (path === 'login') {
    const attempts = (db.attempts[email] ??= { count: 0, until: 0 })
    if (attempts.until > Date.now())
      fail('Too many attempts.', 'RATE_LIMIT', Math.ceil((attempts.until - Date.now()) / 1000))
    if (!user || user.hash !== (await digest(b.password, user.salt))) {
      if (++attempts.count >= 5) {
        attempts.count = 0
        attempts.until = Date.now() + 60000
        fail('Too many attempts.', 'RATE_LIMIT', 60)
      }
      fail('Incorrect email or password.', 'INVALID_LOGIN')
    }
    delete db.attempts[email]
    if (user.state === 'unverified' || user.twoFactor)
      return {
        status: 'verify',
        challenge: await challenge(
          db,
          email,
          user.state === 'unverified' ? 'signup' : 'login',
          Boolean(b.remember),
        ),
      }
    return start(db, user, Boolean(b.remember))
  }
  if (path === 'register') {
    if (
      user ||
      db.accounts.some((a) => a.username.toLowerCase() === b.username.toLowerCase()) ||
      db.approvals.some((a) => a.email.toLowerCase() === email)
    )
      fail('Email or Minecraft name is already registered.', 'CONFLICT')
    const salt = uid()
    db.accounts.push({
      name: b.name,
      username: b.username,
      email,
      role: 'Helper',
      twoFactor: false,
      notifications: true,
      state: 'unverified',
      invited: b.invite === 'DEMO-STAFF',
      salt,
      hash: await digest(b.password, salt),
    })
    return { status: 'verify', challenge: await challenge(db, email, 'signup') }
  }
  if (path === 'forgot-password')
    return { status: 'verify', challenge: await challenge(db, email, 'reset') }
  if (path === 'otp/resend' || path === 'otp/verify') {
    const c = db.challenges.find((c) => c.challengeId === b.challengeId)
    if (!c) fail('Restart the verification process.', 'EXPIRED')
    if (path === 'otp/resend') return challenge(db, c.email, c.purpose, c.remember)
    if (Date.now() > c.expires || c.tries >= 5) fail('Request a fresh code.', 'EXPIRED')
    const account = db.accounts.find((a) => a.email === c.email)
    c.tries++
    if (!account || c.hash !== (await digest(b.code, c.challengeId)))
      fail('Incorrect verification code.', 'INVALID_OTP')
    db.challenges = db.challenges.filter((item) => item !== c)
    if (c.purpose === 'reset') {
      const token = uid()
      db.resets.push({ email: c.email, token, expires: Date.now() + 300000 })
      return { status: 'reset', resetToken: token }
    }
    if (c.purpose === 'signup') {
      account.state = account.invited ? 'active' : 'pending'
      if (!account.invited)
        db.approvals.unshift({
          id: uid(),
          username: account.username,
          name: account.name,
          email: account.email,
          verified: time(),
          status: 'Pending',
          role: 'Helper',
          reason: '',
        })
      emailLog(db, c.email, 'Welcome')
    }
    return start(db, account, c.remember)
  }
  if (path === 'reset-password') {
    const reset = db.resets.find((r) => r.token === b.resetToken && r.expires > Date.now())
    const account = reset && db.accounts.find((a) => a.email === reset.email)
    if (!account) fail('Reset link expired. Request a new code.', 'EXPIRED')
    await password(db, account, b.password)
    return
  }
  fail('Unknown auth operation.', 'NOT_FOUND')
}
