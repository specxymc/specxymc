import { z } from 'zod'
import { Form } from '@/components/common/Form'
import { required } from '@/utils/validators'
import { execute } from '@/services/api'
import type { Release } from '@/types/content.types'
import { changelogs } from './content.service'
export function ChangelogForm({ row, close }: { row?: Release; close: () => void }) {
  const notes = z.string().trim().max(5000)
  return (
    <Form
      initial={
        row || { version: '', added: '', improved: '', fixed: '', removed: '', published: false }
      }
      schema={z
        .object({
          version: required,
          added: notes,
          improved: notes,
          fixed: notes,
          removed: notes,
          published: z.boolean(),
        })
        .refine((v) => !!(v.added || v.improved || v.fixed || v.removed), {
          path: ['added'],
          message: 'Include at least one change.',
        })}
      fields={[
        { name: 'version', label: 'Version' },
        { name: 'added', type: 'textarea', label: 'Added' },
        { name: 'improved', type: 'textarea', label: 'Improved' },
        { name: 'fixed', type: 'textarea', label: 'Fixed' },
        { name: 'removed', type: 'textarea', label: 'Removed' },
        { name: 'published', type: 'checkbox', label: 'Publish on save' },
      ]}
      submit="Save release"
      onSave={(v) => execute(() => changelogs.save(v, row?.id), 'Release saved', close)}
    />
  )
}
