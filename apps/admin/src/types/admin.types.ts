import type { Role, Permission } from './permission.types'
import type { Config } from './settings.types'
export interface Profile {
  name: string
  username: string
  email: string
  role: Role
  twoFactor: boolean
  notifications: boolean
}
export interface Session {
  user: Profile
  permissions: Permission[]
  config: Config
  devices: { id: string; agent: string; created: string; current: boolean }[]
}
export interface Challenge {
  challengeId: string
  email: string
  expires: number
  resendAt: number
  demoCode?: string
}
export interface Outcome {
  status: 'active' | 'pending' | 'rejected' | 'verify' | 'reset'
  challenge?: Challenge
  resetToken?: string
}
export interface Realm {
  id: string
  name: string
  version: string
  capacity: number
  players: number
  tps: number
  cpu: number
  ram: number
  uptime: string
  status: 'Online' | 'Offline' | 'Maintenance'
}
export interface Overview {
  online: number
  revenue: number | null
  tickets: number | null
  appeals: number | null
  approvals: number | null
  tps: number
  series: { date: string; revenue: number | null; players: number }[]
  realms: Realm[]
  activity: import('./log.types').EventLog[]
}
