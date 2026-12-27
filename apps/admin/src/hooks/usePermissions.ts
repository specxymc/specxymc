import { useSession } from './useAuth'
import type { Permission } from '@/types/permission.types'
export function usePermissions() {
  const { permissions } = useSession()
  return (permission?: Permission) => !permission || permissions.includes(permission)
}
