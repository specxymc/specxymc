import { useState } from 'react'
import { Page } from '@/components/common/Page'
import { DataTable } from '@/components/common/DataTable'
import { Modal } from '@/components/common/Modal'
import { Badge } from '@/components/common/Badge'
import { useData } from '@/services/api'
import { tickets } from '@/features/support-admin/ticket.service'
import { TicketThread } from '@/features/support-admin/TicketThread'
export function TicketsPage() {
  const rows = useData(tickets),
    [id, set] = useState(''),
    t = rows.find((r) => r.id === id)
  return (
    <Page title="Support inbox">
      <DataTable
        rows={rows}
        search={(r) => [r.id, r.subject, r.username, r.assignee].join(' ')}
        filters={{
          Priority: (r) => r.priority,
          Status: (r) => r.status,
          Category: (r) => r.category,
        }}
        columns={[
          {
            label: 'Ticket',
            cell: (r) => (
              <button className="link" onClick={() => set(r.id)}>
                {r.id} · {r.subject}
              </button>
            ),
          },
          { label: 'Player', cell: (r) => r.username },
          { label: 'Priority', cell: (r) => <Badge value={r.priority} /> },
          { label: 'Category', cell: (r) => r.category },
          { label: 'Assignee', cell: (r) => r.assignee },
          { label: 'Status', cell: (r) => <Badge value={r.status} /> },
        ]}
      />
      {t && (
        <Modal drawer title={t.id} close={() => set('')}>
          <TicketThread ticket={t} />
        </Modal>
      )}
    </Page>
  )
}
