import type { roles } from '@/utils/constants'
import type { permissions } from '@/utils/permissions'
export type Role = (typeof roles)[number]
export type Permission = keyof typeof permissions
export type Matrix = Record<Role, Permission[]>
