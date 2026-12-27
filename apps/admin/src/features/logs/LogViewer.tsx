import { useState } from 'react'
import { Download } from 'lucide-react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { DataTable } from '@/components/common/DataTable'
import { useData } from '@/services/api'
import { day, dateTime } from '@/utils/formatDate'
import { channels } from '@/utils/constants'
import { exportCsv } from '@/utils/exportCsv'
import { blank, LogFilters } from './LogFilters'
import { logs } from './log.service'
export function LogViewer() {
  const rows = useData(logs),
    [index, set] = useState(0),
    [filters, filter] = useState(blank)
  const group = rows.filter((r) => r.channel === channels[index])
  const { from, to, term, action, severity } = filters
  const visible = group.filter((r) => {
    const date = day(new Date(r.created))
    return (
      (!from || date >= from) &&
      (!to || date <= to) &&
      (!severity || severity === r.severity) &&
      (!action || action === r.action) &&
      Object.values(r).join(' ').toLowerCase().includes(term.trim().toLowerCase())
    )
  })
  return (
    <>
      <div className="between">
        <div className="tabs">
          {channels.map((c, i) => (
            <Button
              key={c}
              className={i === index ? 'primary' : ''}
              onClick={() => {
                set(i)
                filter(blank)
              }}
            >
              {c}
            </Button>
          ))}
        </div>
        <Button disabled={!visible.length} onClick={() => exportCsv(visible)}>
          <Download />
          Export CSV
        </Button>
      </div>
      <LogFilters rows={group} value={filters} set={filter} />
      <DataTable
        key={index + JSON.stringify(filters)}
        rows={visible}
        columns={[
          { label: 'Timestamp', cell: (r) => <code>{dateTime(r.created)}</code> },
          {
            label: index === 2 ? 'Sender' : 'Actor',
            cell: (r) => (
              <>
                {r.actor} <Badge value={r.role} />
              </>
            ),
          },
          { label: index === 2 ? 'Template' : 'Action', cell: (r) => r.action },
          { label: index === 2 ? 'Recipient' : 'Target', cell: (r) => <code>{r.target}</code> },
          { label: 'Status', cell: (r) => <Badge value={r.status} /> },
          { label: 'Severity', cell: (r) => <Badge value={r.severity} /> },
          {
            label: 'Metadata / diff',
            cell: (r) => <p className="mono whitespace-pre-wrap text-left">{r.metadata}</p>,
          },
        ]}
      />
    </>
  )
}
