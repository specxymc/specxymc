import { z } from 'zod'
import { Form } from '@/components/common/Form'
import { Button } from '@/components/common/Button'
import { usePermissions } from '@/hooks/usePermissions'
import { execute } from '@/services/api'
import { sender } from '@/utils/constants'
import { paragraph } from '@/utils/validators'
import type { Appeal } from '@/types/ticket.types'
import { review } from './ticket.service'
const templates = {
  'Info requested': 'Please send the full recording with timestamps.',
  Approved: 'Your appeal was approved. The ban has been lifted.',
  Denied: 'Your appeal was denied after reviewing the evidence. The ban remains in place.',
}
export function AppealReview({ appeal: a, close }: { appeal: Appeal; close: () => void }) {
  const can = usePermissions()
  return (
    <>
      <h3>{a.context}</h3>
      <p>{a.statement}</p>
      <h3>Evidence preview</h3>
      <pre className="inset whitespace-pre-wrap break-words">{a.evidence}</pre>
      {a.reply && <p>Last reply · {a.reply}</p>}
      {can('appeals') && !['Denied', 'Approved'].includes(a.status) && (
        <Form
          initial={{ status: 'Info requested' as keyof typeof templates, reply: '' }}
          schema={z.object({
            status: z.enum(['Approved', 'Denied', 'Info requested']),
            reply: paragraph,
          })}
          fields={[
            { name: 'status', label: 'Decision', type: 'select', options: Object.keys(templates) },
            { name: 'reply', label: 'Reply from ' + sender, type: 'textarea' },
          ]}
          extra={(f, v) => (
            <Button onClick={() => f.setValue('reply', templates[v.status])}>
              Use decision template
            </Button>
          )}
          onSave={(v) => execute(() => review(a.id, v), 'Decision sent', close)}
          submit="Send decision"
        />
      )}
    </>
  )
}
