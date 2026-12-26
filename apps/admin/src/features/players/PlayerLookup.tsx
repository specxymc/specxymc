import { Link, useSearchParams } from 'react-router-dom'
import { DataTable } from '@/components/common/DataTable'
import { Badge } from '@/components/common/Badge'
import { Avatar } from '@/components/common/Avatar'
import { useData } from '@/services/api'
import { players } from './player.service'
export function PlayerLookup() {
  const list = useData(players),
    [params] = useSearchParams()
  return (
    <DataTable
      rows={list}
      initialSearch={params.get('q') || ''}
      search={(p) => p.username + ' ' + p.id + ' ' + p.id.replaceAll('-', '')}
      placeholder="Minecraft username or UUID"
      filters={{ Edition: (p) => p.edition, Realm: (p) => p.realm, Rank: (p) => p.rank }}
      columns={[
        {
          label: 'Player',
          cell: (p) => (
            <Link className="row" to={'/players/' + p.id}>
              <Avatar name={p.username} />
              {p.username}
            </Link>
          ),
        },
        { label: 'Edition', cell: (p) => <Badge value={p.edition} /> },
        { label: 'Rank', cell: (p) => p.rank },
        { label: 'Realm', cell: (p) => <Badge value={p.realm} /> },
        { label: 'UUID', cell: (p) => <code>{p.id}</code> },
        { label: 'Profile', cell: (p) => <Link to={'/players/' + p.id}>View →</Link> },
      ]}
    />
  )
}
