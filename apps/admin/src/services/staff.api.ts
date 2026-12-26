import { list, resource, api } from './api'
import type { Staff, Approval, Contribution } from '@/types/staff.types'
export const staff = resource<Staff>('staff')
export const approvals = list<Approval[]>('approvals')
export const decide = (id: string, data: Pick<Approval, 'status' | 'role' | 'reason'>) =>
  api<void>('POST', '/admin/approvals/' + id + '/decision', data)
export const contributions = (id: string) =>
  resource<Contribution>('staff/' + id + '/contributions')
