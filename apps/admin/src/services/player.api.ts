import { list, api } from './api'
import type { Player, Details, Penalty } from '@/types/player.types'
export const players = list<Player[]>('players')
export const punishments = list<Penalty[]>('punishments')
export const player = (id: string) => list<Details>('players/' + encodeURIComponent(id))
export const note = (id: string, body: string) =>
  api<void>('POST', '/admin/players/' + encodeURIComponent(id) + '/notes', { body })
export const moderate = (id: string, data: Pick<Penalty, 'action' | 'hours' | 'reason'>) =>
  api<void>('POST', '/admin/players/' + encodeURIComponent(id) + '/punishments', data)
