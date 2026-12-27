import { useState } from 'react'
import { Manager } from '@/components/common/Manager'
import { Badge } from '@/components/common/Badge'
import { Modal } from '@/components/common/Modal'
import { Avatar } from '@/components/common/Avatar'
import { usePermissions } from '@/hooks/usePermissions'
import { useData } from '@/services/api'
import { staff } from '@/features/staff/staff.service'
import { StaffProfileForm } from '@/features/staff/StaffProfileForm'
import { ContributionForm } from '@/features/staff/ContributionForm'
export function StaffPage() {
  const rows = useData(staff),
    [id, set] = useState(''),
    person = rows.find((r) => r.id === id),
    can = usePermissions()
  return (
    <Manager
      rows={rows}
      manage={can('directory')}
      title="Staff directory"
      entity="staff profile"
      editor={(close, row) => <StaffProfileForm {...{ row, close }} />}
      remove={staff.remove}
      search={(r) => r.name + ' ' + r.username}
      filters={{ Role: (r) => r.role }}
      columns={[
        {
          label: 'Staff',
          cell: (r) => (
            <span className="row">
              <Avatar name={r.username} />
              {r.name}
            </span>
          ),
        },
        { label: 'Minecraft', cell: (r) => r.username },
        { label: 'Public role', cell: (r) => <Badge value={r.role} /> },
        { label: 'Joined', cell: (r) => r.joined },
        { label: 'Status', cell: (r) => <Badge value={r.active ? 'Active' : 'Inactive'} /> },
      ]}
      actions={(r) => (
        <button className="link" onClick={() => set(r.id)}>
          Contributions ({r.contributions.length})
        </button>
      )}
    >
      {person && (
        <Modal title={person.name} drawer close={() => set('')}>
          <ContributionForm person={person} />
        </Modal>
      )}
      <p>Public directory roles do not grant portal access.</p>
    </Manager>
  )
}
