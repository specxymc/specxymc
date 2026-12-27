import { list, api } from './api'
import type { Ticket, Appeal } from '@/types/ticket.types'
export const tickets = list<Ticket[]>('tickets')
export const appeals = list<Appeal[]>('appeals')
export const agents = list<string[]>('agents')
export const updateTicket = (id: string, data: Pick<Ticket, 'assignee' | 'status'>) =>
  api<void>('PUT', '/admin/tickets/' + encodeURIComponent(id), data)
export const reply = (id: string, data: { body: string; internal: boolean }) =>
  api<void>('POST', '/admin/tickets/' + encodeURIComponent(id) + '/messages', data)
export const review = (id: string, data: Pick<Appeal, 'status' | 'reply'>) =>
  api<void>('POST', '/admin/appeals/' + encodeURIComponent(id) + '/review', data)
