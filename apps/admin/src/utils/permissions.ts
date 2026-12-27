import type { Role, Permission, Matrix } from '@/types/permission.types'
export const permissions = {
  players: 'Player lookup',
  moderate: 'Moderation & notes',
  store: 'Store access',
  catalog: 'Manage catalog',
  payments: 'Order actions',
  support: 'Support inbox',
  reply: 'Reply & assign',
  appeals: 'Appeal decisions',
  staff: 'Staff directory',
  directory: 'Manage staff',
  approvals: 'Account approvals',
  content: 'Content access',
  publish: 'Manage content',
  roles: 'Manage permissions',
  logs: 'Audit center',
  servers: 'Realm status',
  operate: 'Manage realms',
  config: 'Portal & email',
}
const all = Object.keys(permissions) as Permission[]
const base: Permission[] = ['players', 'support', 'reply', 'staff', 'servers']
const mod: Permission[] = [...base, 'moderate']
export const initialMatrix: Matrix = {
  Owner: all,
  Manager: all.filter((p) => p !== 'roles'),
  Admin: [...mod, 'logs', 'store', 'catalog', 'appeals', 'content', 'publish', 'operate'],
  Dev: ['servers', 'operate', 'logs', 'players', 'staff', 'content'],
  'Sr. Mod': [...mod, 'appeals', 'logs'],
  Mod: mod,
  Helper: base,
}
export function allowed(role: Role, perm: Permission) {
  return role === 'Owner' || (perm !== 'roles' && (perm !== 'approvals' || role === 'Manager'))
}
export const dependencies: Partial<Record<Permission, Permission>> = {
  moderate: 'players',
  catalog: 'store',
  payments: 'store',
  reply: 'support',
  appeals: 'support',
  directory: 'staff',
  publish: 'content',
  operate: 'servers',
}
