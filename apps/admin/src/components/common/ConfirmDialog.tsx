import { Modal } from './Modal'
import { Button } from './Button'
import { useState, type ReactNode } from 'react'
import { execute } from '@/services/api'
export function ConfirmDialog({
  label,
  title,
  children,
  action,
  done,
  danger = false,
  success = 'Changes saved',
  disabled = false,
}: {
  label: ReactNode
  title: string
  children: ReactNode
  action: () => Promise<unknown>
  done?: () => void
  danger?: boolean
  success?: string
  disabled?: boolean
}) {
  const [open, set] = useState(false),
    [busy, pending] = useState(false)
  return (
    <>
      <Button disabled={disabled} className={danger ? 'text-danger' : ''} onClick={() => set(true)}>
        {label}
      </Button>
      {open && (
        <Modal title={title} close={() => set(false)}>
          <div className="text-muted">{children}</div>
          <div className="row justify-end">
            <Button onClick={() => set(false)}>Cancel</Button>
            <Button
              disabled={busy}
              className={danger ? 'danger' : 'primary'}
              onClick={async () => {
                pending(true)
                await execute(action, success, () => {
                  set(false)
                  done?.()
                })
                pending(false)
              }}
            >
              Confirm
            </Button>
          </div>
        </Modal>
      )}
    </>
  )
}
