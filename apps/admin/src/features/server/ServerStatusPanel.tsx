import { useState } from 'react'
import { z } from 'zod'
import { Radio, Power } from 'lucide-react'
import { Form } from '@/components/common/Form'
import { Button } from '@/components/common/Button'
import { Badge } from '@/components/common/Badge'
import { Modal } from '@/components/common/Modal'
import { usePermissions } from '@/hooks/usePermissions'
import { execute } from '@/services/api'
import { required } from '@/utils/validators'
import type { Realm } from '@/types/admin.types'
import { request, servers } from './server.service'
export function RealmForm({ row, close }: { row?: Realm; close: () => void }) {
  return (
    <Form
      initial={row || { name: '', version: '', capacity: 500 }}
      schema={z.object({
        name: required,
        version: required,
        capacity: z
          .number()
          .int()
          .min(Math.max(row?.players || 0, 1)),
      })}
      fields={[
        { name: 'name', label: 'Realm name' },
        { name: 'version', label: 'Minecraft version' },
        { name: 'capacity', type: 'number', label: 'Capacity' },
      ]}
      submit="Save realm"
      onSave={(v) => execute(() => servers.save(v, row?.id), 'Realm saved', close)}
    />
  )
}
export function ServerStatusPanel({ realm: r }: { realm: Realm }) {
  const can = usePermissions(),
    [action, set] = useState<'maintenance' | 'broadcast' | 'edit'>()
  const close = () => set(undefined)
  return (
    <article className="panel">
      <div className="between">
        <h2>{r.name}</h2>
        <Badge value={r.status} />
      </div>
      <div className="stack">
        <div className="between">
          <span>
            {r.players} / {r.capacity} players
          </span>
          <code>{r.tps} TPS</code>
        </div>
        {(['ram', 'cpu'] as const).map((m) => (
          <div key={m}>
            <div className="between text-muted text-xs uppercase mb-2">
              {m}
              <span>{r[m]}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10">
              <div
                className={'h-full rounded-full ' + (m === 'ram' ? 'bg-brand' : 'bg-info')}
                style={{ width: r[m] + '%' }}
              />
            </div>
          </div>
        ))}
        <p>
          v{r.version} · Uptime {r.uptime}
        </p>
        {can('operate') && (
          <div className="row">
            <Button onClick={() => set('edit')}>Edit</Button>
            <Button disabled={r.status !== 'Online'} onClick={() => set('broadcast')}>
              <Radio />
              Broadcast
            </Button>
            <Button onClick={() => set('maintenance')}>
              <Power />
              {r.status === 'Maintenance' ? 'End maintenance' : 'Maintenance'}
            </Button>
          </div>
        )}
      </div>
      {action && (
        <Modal close={close} title={r.name + ' · ' + action}>
          {action === 'edit' ? (
            <RealmForm row={r} close={close} />
          ) : (
            <>
              <p>
                {action === 'broadcast'
                  ? 'All connected players in this realm will receive this message.'
                  : r.status === 'Maintenance'
                    ? 'Request that this realm return to service.'
                    : 'This request will disconnect players on this realm.'}
              </p>
              <Form
                initial={{ message: '', confirmed: false }}
                schema={z.object({
                  message: required,
                  confirmed: z.boolean().refine(Boolean, 'Confirm this request.'),
                })}
                fields={[
                  {
                    name: 'message',
                    label: action === 'broadcast' ? 'Broadcast message' : 'Maintenance reason',
                  },
                  {
                    name: 'confirmed',
                    label: 'I confirm this request for ' + r.name,
                    type: 'checkbox',
                  },
                ]}
                submit="Send request"
                danger={action === 'maintenance'}
                onSave={(v) =>
                  execute(() => request(r.id, action, v.message), 'Request accepted', close)
                }
              />
            </>
          )}
        </Modal>
      )}
    </article>
  )
}
