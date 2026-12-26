import type { Role } from './permission.types'
export interface Approval {
  id: string
  email: string
  name: string
  username: string
  verified: string
  status: 'Pending' | 'Approved' | 'Rejected'
  role: Role
  reason: string
}
export interface Contribution {
  id: string
  category: string
  description: string
  date: string
}
export interface Staff {
  id: string
  name: string
  username: string
  role: Role
  joined: string
  bio: string
  socials: string
  active: boolean
  contributions: Contribution[]
}
