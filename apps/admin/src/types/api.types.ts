import type { Profile, Realm, Challenge } from './admin.types'
import type { Matrix } from './permission.types'
import type { Config, Template } from './settings.types'
import type { Player, Penalty } from './player.types'
import type { Order, Coupon, Product } from './store.types'
import type { Appeal, Ticket } from './ticket.types'
import type { Approval, Staff } from './staff.types'
import type { Post, Release } from './content.types'
import type { EventLog } from './log.types'
export interface Account extends Profile {
  hash: string
  salt: string
  state: 'active' | 'pending' | 'rejected' | 'unverified'
  invited: boolean
}
export interface Database {
  accounts: Account[]
  sessions: {
    email: string
    id: string
    device: string
    agent: string
    created: string
    remember: boolean
  }[]
  challenges: (Challenge & {
    hash: string
    purpose: 'signup' | 'reset' | 'login'
    remember: boolean
    tries: number
  })[]
  resets: { email: string; token: string; expires: number }[]
  attempts: Record<string, { count: number; until: number }>
  players: Player[]
  punishments: Penalty[]
  products: Product[]
  coupons: Coupon[]
  orders: Order[]
  tickets: Ticket[]
  appeals: Appeal[]
  staff: Staff[]
  approvals: Approval[]
  announcements: Post[]
  changelogs: Release[]
  logs: EventLog[]
  servers: Realm[]
  templates: Template[]
  config: Config
  roles: Matrix
}
export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'
export interface Problem {
  message: string
  code: string
  retryAfter?: number
}
