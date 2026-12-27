import { useState } from 'react'
import { z } from 'zod'
import { Form } from '@/components/common/Form'
import { Button } from '@/components/common/Button'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { paragraph, required } from '@/utils/validators'
import { execute } from '@/services/api'
import type { Staff, Contribution } from '@/types/staff.types'
import { day } from '@/utils/formatDate'
import { usePermissions } from '@/hooks/usePermissions'
import { contributions } from './staff.service'
export function ContributionForm({ person: p }: { person: Staff }) {
  const [row, set] = useState<Contribution>(),
    can = usePermissions(),
    service = contributions(p.id)
  return (
    <>
      <p>{p.bio}</p>
      <p>{p.socials}</p>
      <h2>Contributions</h2>
      {p.contributions.map((c) => (
        <div className="inset stack" key={c.id}>
          <strong>
            {c.category} · {c.date}
          </strong>
          <p>{c.description}</p>
          {can('directory') && (
            <div className="row">
              <Button onClick={() => set(c)}>Edit</Button>
              <ConfirmDialog
                danger
                label="Delete"
                title="Delete contribution?"
                action={() => service.remove(c.id)}
                done={() => set(undefined)}
              >
                {c.description}
              </ConfirmDialog>
            </div>
          )}
        </div>
      ))}
      {can('directory') && (
        <Form
          key={row?.id || 'new'}
          initial={row || { category: 'Builds', description: '', date: day() }}
          schema={z.object({ category: required, description: paragraph, date: z.iso.date() })}
          fields={[
            {
              name: 'category',
              label: 'Category',
              type: 'select',
              options: ['Builds', 'Plugins', 'Events', 'Tickets resolved', 'Milestones'],
            },
            { name: 'date', type: 'date', label: 'Date' },
            { name: 'description', type: 'textarea', label: 'Description' },
          ]}
          onSave={async (v, f) => {
            if (await execute(() => service.save(v, row?.id), 'Contribution saved')) {
              set(undefined)
              f.reset()
            }
          }}
          submit={row ? 'Save contribution' : 'Add contribution'}
        />
      )}
    </>
  )
}
