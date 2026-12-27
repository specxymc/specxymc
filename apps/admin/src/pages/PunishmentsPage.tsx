import { Link } from 'react-router-dom'
import { DataTable } from '@/components/common/DataTable'
import { Badge } from '@/components/common/Badge'
import { Page } from '@/components/common/Page'
import { useData } from '@/services/api'
import { punishments } from '@/features/players/player.service'
import type { Penalty } from '@/types/player.types'
import { dateTime } from '@/utils/formatDate'
export function History({ rows }: { rows: Penalty[] }) {
  return (
    <DataTable
      rows={rows}
      search={(p) => [p.username, p.reason, p.actor, p.playerId].join(' ')}
      filters={{ Action: (p) => p.action, Status: (p) => p.status }}
      columns={[
        { label: 'Player', cell: (p) => <Link to={'/players/' + p.playerId}>{p.username}</Link> },
        { label: 'Action', cell: (p) => <Badge value={p.action} /> },
        { label: 'Reason', cell: (p) => <p>{p.reason}</p> },
        { label: 'Duration', cell: (p) => (p.hours ? p.hours + 'h' : '—') },
        { label: 'Status', cell: (p) => <Badge value={p.status} /> },
        { label: 'Staff', cell: (p) => p.actor },
        { label: 'Date', cell: (p) => dateTime(p.created) },
      ]}
    />
  )
}
export function PunishmentsPage() {
  const rows = useData(punishments)
  return (
    <Page title="Punishments">
      <History rows={rows} />
    </Page>
  )
}
