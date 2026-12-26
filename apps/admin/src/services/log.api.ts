import { list } from './api'
import type { EventLog } from '@/types/log.types'
export const logs = list<EventLog[]>('logs')
