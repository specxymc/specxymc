import type { channels } from '@/utils/constants'
export interface EventLog {
  id: string
  channel: (typeof channels)[number]
  actor: string
  role: string
  action: string
  target: string
  created: string
  severity: 'Info' | 'Warning' | 'Critical'
  metadata: string
  status: string
}
