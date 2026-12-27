import { z } from 'zod'
import { Form } from '@/components/common/Form'
import { Badge } from '@/components/common/Badge'
import { usePermissions } from '@/hooks/usePermissions'
import { useData, execute } from '@/services/api'
import { sender } from '@/utils/constants'
import { dateTime } from '@/utils/formatDate'
import { required, paragraph } from '@/utils/validators'
import type { Ticket } from '@/types/ticket.types'
import { agents, reply, updateTicket } from './ticket.service'
export function TicketThread({ ticket: t }: { ticket: Ticket }) {
  const staff = useData(agents),
    can = usePermissions()
  const options = [...new Set(['Unassigned', ...staff, t.assignee])]
  return (
    <>
      <h2>{t.subject}</h2>
      <div className="row">
        <Badge value={t.priority} />
        <Badge value={t.status} />
        <span>
          {t.category} · {t.username}
        </span>
      </div>
      {can('reply') && (
        <Form
          key={t.status + t.assignee}
          split
          initial={{ assignee: t.assignee, status: t.status }}
          schema={z.object({ assignee: required, status: z.enum(['Open', 'Waiting', 'Closed']) })}
          fields={[
            { name: 'assignee', type: 'select', options, label: 'Assignee' },
            {
              name: 'status',
              type: 'select',
              options: ['Open', 'Waiting', 'Closed'],
              label: 'Status',
            },
          ]}
          submit="Update ticket"
          onSave={(v) => execute(() => updateTicket(t.id, v), 'Ticket updated')}
        />
      )}
      {t.messages.map((m, i) => (
        <article key={i} className={'inset ' + (m.internal ? 'border-gold/40' : '')}>
          <div className="between">
            <strong>{m.author}</strong>
            <small>{dateTime(m.created)}</small>
          </div>
          {m.internal && <Badge value="Staff only" />}
          <p className="whitespace-pre-wrap mt-2">{m.body}</p>
        </article>
      ))}
      {can('reply') && (
        <Form
          initial={{ body: '', internal: false }}
          schema={z.object({ body: paragraph, internal: z.boolean() })}
          fields={[
            { name: 'body', label: 'Message', type: 'textarea' },
            { name: 'internal', type: 'checkbox', label: 'Internal staff note' },
          ]}
          extra={(f, v) => (
            <>
              <select
                aria-label="Canned responses"
                value=""
                onChange={(e) => f.setValue('body', e.target.value)}
              >
                <option value="" disabled>
                  Canned responses
                </option>
                <option value="Thanks for the report. We’re reviewing the server logs.">
                  Investigating
                </option>
                <option value="Please share your order ID and Minecraft username so we can help.">
                  Order details
                </option>
                <option value="This is fixed. Please reconnect and let us know if you still need help.">
                  Resolved
                </option>
              </select>
              <div>
                <Badge value={v.internal ? 'Staff only · No email' : 'Email from ' + sender} />
              </div>
            </>
          )}
          onSave={async (v, f) => {
            if (await execute(() => reply(t.id, v), v.internal ? 'Note saved' : 'Reply submitted'))
              f.reset()
          }}
          submit="Send message"
        />
      )}
    </>
  )
}
