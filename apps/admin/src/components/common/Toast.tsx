import { CheckCircle, Info, X, AlertCircle } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useToast, dismiss } from '@/hooks/useToast'
export function Toast() {
  const items = useToast((s) => s.items)
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = host.current
    if (!node?.showPopover) return
    if (items.length) {
      node.hidePopover()
      node.showPopover()
    } else node.hidePopover()
  }, [items])
  return (
    <div className="toasts" ref={host} popover="manual">
      {items.map((t) => (
        <div className="toast" key={t.id} role="status">
          {t.kind === 'error' ? (
            <AlertCircle className="text-danger" />
          ) : t.kind === 'otp' ? (
            <Info className="text-info" />
          ) : (
            <CheckCircle className="text-good" />
          )}
          {t.message}
          <button aria-label="Dismiss toast" onClick={() => dismiss(t.id)}>
            <X />
          </button>
        </div>
      ))}
    </div>
  )
}
