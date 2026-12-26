import { api, list } from './api'
import type { Matrix } from '@/types/permission.types'
export const rolesApi = list<Matrix>('roles')
export const saveRoles = (matrix: Matrix) => api<void>('PUT', '/admin/roles', matrix)
