import { api, list } from './api'
import type { Template, Config } from '@/types/settings.types'
import type { Profile } from '@/types/admin.types'
export const templates = list<Template[]>('templates')
export const saveTemplate = (id: string, data: Omit<Template, 'id'>) =>
  api<void>('PUT', '/admin/templates/' + encodeURIComponent(id), data)
export const profile = (data: Pick<Profile, 'username' | 'name' | 'twoFactor' | 'notifications'>) =>
  api<void>('PUT', '/admin/profile', data)
export const changePassword = (current: string, password: string) =>
  api<void>('PUT', '/admin/password', { current, password })
export const revokeSession = (deviceId: string) =>
  api<void>('DELETE', '/admin/sessions/' + encodeURIComponent(deviceId))
export const links = (data: Config['links']) => api<void>('PUT', '/admin/links', data)
