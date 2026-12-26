import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Badge } from '@/components/common/Badge'
import type { Order } from '@/types/store.types'
import { fulfill } from './storeAdmin.service'
import { usePermissions } from '@/hooks/usePermissions'
import { inr } from '@/utils/formatPrice'
import { dateTime } from '@/utils/formatDate'
export function OrderActions({ order: o }: { order: Order }) {
  const can = usePermissions()
  return (
    <>
      <h2>
        {o.product} · {inr(o.total)}
      </h2>
      <p>
        {o.username} · {dateTime(o.created)}
      </p>
      <div className="inset stack">
        <div className="between">
          Razorpay verification <Badge value={o.payment} />
        </div>
        <code>{o.paymentId}</code>
        <div className="between">
          Delivery · {o.deliveries} attempts
          <Badge value={o.delivery} />
        </div>
        <div className="between">
          Refund
          <Badge value={o.refund} />
        </div>
      </div>
      {can('payments') && o.payment === 'Verified' && o.refund === 'None' && (
        <div className="row">
          <ConfirmDialog
            title="Redeliver order?"
            label="Redeliver in-game"
            action={() => fulfill(o.id, 'redeliver')}
            success="Delivery requested"
          >
            Run delivery for {o.product} again for {o.username}? Check for duplicate rewards first.
          </ConfirmDialog>
          <ConfirmDialog
            danger
            title="Request refund?"
            label="Request refund"
            action={() => fulfill(o.id, 'refund')}
            success="Refund requested"
          >
            Request review for {inr(o.total)}. Only the payment service can issue a refund.
          </ConfirmDialog>
        </div>
      )}
    </>
  )
}
