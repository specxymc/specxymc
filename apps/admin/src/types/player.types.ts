import type { actions } from '@/utils/constants'
export interface Player {
  id: string
  username: string
  edition: 'Java' | 'Bedrock'
  rank: string
  realm: string
  balance: number
  alts: string[]
  notes: string[]
}
export interface Penalty {
  id: string
  playerId: string
  username: string
  action: (typeof actions)[number]
  reason: string
  hours: number
  actor: string
  created: string
  status: 'Active' | 'Expired' | 'Revoked' | 'Logged'
}
export interface Details extends Player {
  history: Penalty[]
  orderCount: number
  spent: number
}
