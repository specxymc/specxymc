import { Page } from '@/components/common/Page'
import { LogViewer } from '@/features/logs/LogViewer'
export function AuditLogsPage() {
  return (
    <Page title="Logs & audit center">
      <LogViewer />
    </Page>
  )
}
