import { allowed, permissions } from '@/utils/permissions'
import type { Permission, Role } from '@/types/permission.types'
export function PermissionToggle({
  role,
  permission,
  checked,
  toggle,
}: {
  role: Role
  permission: Permission
  checked: boolean
  toggle: () => void
}) {
  return (
    <input
      type="checkbox"
      aria-label={role + ' ' + permissions[permission]}
      disabled={role === 'Owner' || !allowed(role, permission)}
      checked={checked}
      onChange={toggle}
    />
  )
}
