import { resource, api, list } from './api'
import type { Realm } from '@/types/admin.types'
export const mapStatus = list<{ status: 'Online' | 'Offline' | 'Maintenance'; checked: string }>(
  'map',
)
export const servers = resource<Realm>('servers')
export const request = (id: string, action: 'maintenance' | 'broadcast', message: string) =>
  api<void>('POST', '/admin/servers/' + encodeURIComponent(id) + '/' + action, { message })
