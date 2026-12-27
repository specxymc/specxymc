import { list } from './api'
import type { Overview } from '@/types/admin.types'
export const dashboard = list<Overview>('dashboard')
