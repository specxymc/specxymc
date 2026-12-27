import { useState } from 'react'
import { Manager } from '@/components/common/Manager'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Modal } from '@/components/common/Modal'
import { usePermissions } from '@/hooks/usePermissions'
import { useData, execute } from '@/services/api'
import { announcements } from '@/features/content/content.service'
import { AnnouncementForm, NetworkContent } from '@/features/content/AnnouncementForm'
export function AnnouncementsPage() {
  const rows = useData(announcements),
    can = usePermissions(),
    [open, set] = useState(false)
  return (
    <Manager
      title="Announcements"
      entity="post"
      rows={[...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned))}
      manage={can('publish')}
      search={(r) => r.title + r.tags + r.body}
      remove={announcements.remove}
      editor={(close, row) => <AnnouncementForm {...{ close, row }} />}
      toolbar={can('publish') && <Button onClick={() => set(true)}>Banner, rules & FAQ</Button>}
      columns={[
        {
          label: 'News',
          cell: (r) => (
            <>
              <strong>{r.title}</strong>
              <p className="line-clamp-2">{r.body}</p>
            </>
          ),
        },
        { label: 'Tags', cell: (r) => r.tags },
        { label: 'Status', cell: (r) => <Badge value={r.published ? 'Published' : 'Draft'} /> },
      ]}
      actions={(r) =>
        can('publish') && (
          <>
            <Button
              onClick={() =>
                execute(() => announcements.save({ pinned: !r.pinned }, r.id), 'Pin updated')
              }
            >
              {r.pinned ? 'Unpin' : 'Pin'}
            </Button>
            <Button
              onClick={() =>
                execute(() => announcements.save({ published: !r.published }, r.id), 'Post updated')
              }
            >
              {r.published ? 'Unpublish' : 'Publish'}
            </Button>
          </>
        )
      }
    >
      {open && (
        <Modal title="Network content" close={() => set(false)}>
          <NetworkContent close={() => set(false)} />
        </Modal>
      )}
    </Manager>
  )
}
