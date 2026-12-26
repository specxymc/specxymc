import { useState } from 'react'
import { Page } from '@/components/common/Page'
import { DataTable } from '@/components/common/DataTable'
import { Modal } from '@/components/common/Modal'
import { Badge } from '@/components/common/Badge'
import { useData } from '@/services/api'
import { appeals } from '@/features/support-admin/ticket.service'
import { AppealReview } from '@/features/support-admin/AppealReview'
export function AppealsPage() {
  const rows = useData(appeals),
    [id, set] = useState(''),
    a = rows.find((r) => r.id === id)
  return (
    <Page title="Ban appeals">
      <DataTable
        rows={rows}
        search={(r) => r.username + ' ' + r.context}
        filters={{ Status: (r) => r.status }}
        columns={[
          { label: 'Player', cell: (r) => r.username },
          { label: 'Punishment', cell: (r) => r.context },
          { label: 'Status', cell: (r) => <Badge value={r.status} /> },
          {
            label: 'Evidence',
            cell: (r) => (
              <button className="link" onClick={() => set(r.id)}>
                Review
              </button>
            ),
          },
        ]}
      />
      {a && (
        <Modal drawer title={a.username} close={() => set('')}>
          <AppealReview appeal={a} close={() => set('')} />
        </Modal>
      )}
    </Page>
  )
}
