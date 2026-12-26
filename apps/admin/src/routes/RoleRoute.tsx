import { Navigate } from 'react-router-dom'
import type { Permission } from '@/types/permission.types'
import type { ReactNode } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
export function RoleRoute({
  permission,
  children,
}: {
  permission?: Permission
  children: ReactNode
}) {
  const can = usePermissions()
  return can(permission) ? children : <Navigate to="/unauthorized" replace />
}
