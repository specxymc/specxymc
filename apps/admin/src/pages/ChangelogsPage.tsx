import { Manager } from '@/components/common/Manager'
import { Badge } from '@/components/common/Badge'
import { usePermissions } from '@/hooks/usePermissions'
import { useData } from '@/services/api'
import { changelogs } from '@/features/content/content.service'
import { ChangelogForm } from '@/features/content/ChangelogForm'
export function ChangelogsPage() {
  const rows = useData(changelogs),
    can = usePermissions()
  return (
    <Manager
      title="Public changelogs"
      entity="release"
      rows={rows}
      manage={can('publish')}
      search={(r) => Object.values(r).join(' ')}
      remove={changelogs.remove}
      editor={(close, row) => <ChangelogForm {...{ close, row }} />}
      columns={[
        { label: 'Version', cell: (r) => <code>{r.version}</code> },
        { label: 'Added', cell: (r) => <p>{r.added}</p> },
        { label: 'Improved', cell: (r) => <p>{r.improved}</p> },
        { label: 'Fixed', cell: (r) => <p>{r.fixed}</p> },
        { label: 'Removed', cell: (r) => <p>{r.removed}</p> },
        { label: 'Status', cell: (r) => <Badge value={r.published ? 'Published' : 'Draft'} /> },
      ]}
    />
  )
}
