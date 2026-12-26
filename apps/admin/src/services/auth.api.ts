import { api } from './api'
import type { Outcome, Challenge, Session } from '@/types/admin.types'
export const authApi = {
  session: () => api<Session | null>('GET', '/auth/me'),
  login: (data: { email: string; password: string; remember: boolean }) =>
    api<Outcome>('POST', '/auth/login', data),
  logout: () => api<void>('POST', '/auth/logout'),
  register: (data: {
    name: string
    username: string
    email: string
    password: string
    invite: string
  }) => api<Outcome>('POST', '/auth/register', data),
  forgot: (email: string) => api<Outcome>('POST', '/auth/forgot-password', { email }),
  verify: (challengeId: string, code: string) =>
    api<Outcome>('POST', '/auth/otp/verify', { challengeId, code }),
  resend: (challengeId: string) => api<Challenge>('POST', '/auth/otp/resend', { challengeId }),
  reset: (resetToken: string, password: string) =>
    api<void>('POST', '/auth/reset-password', { resetToken, password }),
}
