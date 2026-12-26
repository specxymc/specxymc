import { Page } from '@/components/common/Page'
import { ApprovalQueue } from '@/features/staff/ApprovalQueue'
export function ApprovalsPage() {
  return (
    <Page title="Account approvals" caption="Only email-verified accounts enter this queue.">
      <ApprovalQueue />
    </Page>
  )
}
