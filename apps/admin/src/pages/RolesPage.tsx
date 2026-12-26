import { Page } from '@/components/common/Page'
import { RoleMatrix } from '@/features/roles/RoleMatrix'
export function RolesPage() {
  return (
    <Page
      title="Roles & permissions"
      caption="Owner access is fixed. The central API must enforce every permission on every request."
    >
      <RoleMatrix />
    </Page>
  )
}
