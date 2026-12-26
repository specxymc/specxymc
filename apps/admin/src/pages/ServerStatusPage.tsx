import { useState } from 'react'
import { ExternalLink, Plus } from 'lucide-react'
import { useSession } from '@/hooks/useAuth'
import { usePermissions } from '@/hooks/usePermissions'
import { useData } from '@/services/api'
import { Badge } from '@/components/common/Badge'
import { dateTime } from '@/utils/formatDate'
import { servers, mapStatus } from '@/features/server/server.service'
import { ServerStatusPanel, RealmForm } from '@/features/server/ServerStatusPanel'
import { Page } from '@/components/common/Page'
import { Button } from '@/components/common/Button'
import { Modal } from '@/components/common/Modal'
export function ServerStatusPage() {
  const rows = useData(servers, 30000),
    map = useData(mapStatus, 30000),
    { config } = useSession(),
    can = usePermissions(),
    [open, set] = useState(false)
  return (
    <Page
      title="Server status"
      actions={
        <>
          <span title={'Checked ' + dateTime(map.checked)}>
            <Badge value={'Map · ' + map.status} />
          </span>
          <a className="btn" target="_blank" rel="noreferrer" href={config.links.Map}>
            Open map <ExternalLink />
          </a>
          {can('operate') && (
            <Button className="primary" onClick={() => set(true)}>
              <Plus />
              Add realm
            </Button>
          )}
        </>
      }
    >
      <div className="tiles">
        {rows.map((r) => (
          <ServerStatusPanel key={r.id} realm={r} />
        ))}
      </div>
      {open && (
        <Modal title="Add realm" close={() => set(false)}>
          <RealmForm close={() => set(false)} />
        </Modal>
      )}
    </Page>
  )
}
