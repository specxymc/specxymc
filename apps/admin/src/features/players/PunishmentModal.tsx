import { useState } from 'react'
import { z } from 'zod'
import { Modal } from '@/components/common/Modal'
import { Form } from '@/components/common/Form'
import { Button } from '@/components/common/Button'
import { actions } from '@/utils/constants'
import { paragraph } from '@/utils/validators'
import type { Penalty, Details } from '@/types/player.types'
import { moderate } from './player.service'
import { execute } from '@/services/api'
const timed = (action: string) => action === 'Mute' || action === 'Temp Ban'
export function PunishmentModal({ player }: { player: Details }) {
  const [action, set] = useState<Penalty['action']>(),
    [confirm, review] = useState<Pick<Penalty, 'action' | 'reason' | 'hours'>>(),
    [busy, pending] = useState(false)
  const banned = player.history.some((p) => p.status === 'Active' && p.action.includes('Ban'))
  const close = () => {
    set(undefined)
    review(undefined)
  }
  return (
    <div className="row">
      {actions.map((a) => (
        <Button
          className={a.includes('Ban') ? 'text-danger' : ''}
          key={a}
          disabled={a === 'Unban' ? !banned : a.includes('Ban') && banned}
          onClick={() => set(a)}
        >
          {a}
        </Button>
      ))}
      {action && (
        <Modal close={close} title={action + ' · ' + player.username}>
          {confirm ? (
            <>
              <p>
                Confirm {action} for {player.username}
                {confirm.hours ? ' for ' + confirm.hours + ' hours' : ''}?
              </p>
              <p className="inset">{confirm.reason}</p>
              <Button
                className="primary"
                disabled={busy}
                onClick={async () => {
                  pending(true)
                  await execute(() => moderate(player.id, confirm), action + ' recorded', close)
                  pending(false)
                }}
              >
                Confirm {action}
              </Button>
            </>
          ) : (
            <Form
              initial={{ hours: 1, reason: '' }}
              schema={z.object({ hours: z.number().int().min(1).max(8760), reason: paragraph })}
              fields={[
                { name: 'reason', label: 'Reason', type: 'textarea' },
                {
                  name: 'hours',
                  label: 'Duration (hours)',
                  type: 'number',
                  hide: () => !timed(action),
                },
              ]}
              submit="Review action"
              onSave={(v) => review({ ...v, action, hours: timed(action) ? v.hours : 0 })}
            />
          )}
        </Modal>
      )}
    </div>
  )
}
