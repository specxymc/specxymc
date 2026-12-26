import { useState } from 'react'
import { z } from 'zod'
import { DataTable } from '@/components/common/DataTable'
import { Modal } from '@/components/common/Modal'
import { Badge } from '@/components/common/Badge'
import { Form } from '@/components/common/Form'
import { execute, useData } from '@/services/api'
import { useSession } from '@/hooks/useAuth'
import { dateTime } from '@/utils/formatDate'
import { roles, sender } from '@/utils/constants'
import { approvals, decide } from './staff.service'
import type { Role } from '@/types/permission.types'
export function ApprovalQueue() {
  const rows = useData(approvals),
    [id, set] = useState(''),
    a = rows.find((r) => r.id === id),
    { user } = useSession()
  const options = user.role === 'Owner' ? roles : roles.slice(2)
  return (
    <>
      <DataTable
        rows={rows}
        search={(r) => [r.email, r.name, r.username].join(' ')}
        filters={{ Status: (r) => r.status }}
        columns={[
          {
            label: 'Applicant',
            cell: (r) => (
              <>
                {r.name}
                <p>{r.email}</p>
              </>
            ),
          },
          { label: 'Minecraft', cell: (r) => r.username },
          { label: 'OTP verified', cell: (r) => dateTime(r.verified) },
          { label: 'Status', cell: (r) => <Badge value={r.status} /> },
          {
            label: 'Decision',
            cell: (r) =>
              r.status === 'Pending' ? (
                <button className="link" onClick={() => set(r.id)}>
                  Review
                </button>
              ) : r.status === 'Approved' ? (
                r.role
              ) : (
                <p>{r.reason}</p>
              ),
          },
        ]}
      />
      {a && (
        <Modal title={'Review ' + a.username} close={() => set('')}>
          <p>
            {a.email} · Notification from {sender}
          </p>
          <Form
            initial={{
              status: 'Approved' as 'Approved' | 'Rejected',
              role: 'Helper' as Role,
              reason: '',
            }}
            schema={z
              .object({
                status: z.enum(['Approved', 'Rejected']),
                role: z.enum(roles),
                reason: z.string().trim().max(1000),
              })
              .refine((v) => v.status === 'Approved' || !!v.reason, {
                message: 'A reason is required.',
                path: ['reason'],
              })}
            fields={[
              {
                name: 'status',
                type: 'select',
                label: 'Decision',
                options: ['Approved', 'Rejected'],
              },
              {
                name: 'role',
                type: 'select',
                label: 'Assign role',
                options,
                hide: (v) => v.status === 'Rejected',
              },
              {
                name: 'reason',
                label: 'Rejection reason',
                type: 'textarea',
                hide: (v) => v.status === 'Approved',
              },
            ]}
            onSave={(v) =>
              execute(
                () => decide(id, { ...v, reason: v.status === 'Approved' ? '' : v.reason }),
                'Decision saved',
                () => set(''),
              )
            }
            submit="Confirm decision"
          />
        </Modal>
      )}
    </>
  )
}
