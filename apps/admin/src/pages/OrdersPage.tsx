import { useState } from 'react'
import { Page } from '@/components/common/Page'
import { DataTable } from '@/components/common/DataTable'
import { Badge } from '@/components/common/Badge'
import { Modal } from '@/components/common/Modal'
import { useData } from '@/services/api'
import { inr } from '@/utils/formatPrice'
import { orders } from '@/features/store-admin/storeAdmin.service'
import { OrderActions } from '@/features/store-admin/OrderActions'
export function OrdersPage() {
  const rows = useData(orders),
    [id, set] = useState(''),
    selected = rows.find((r) => r.id === id)
  return (
    <Page title="Orders & payments" caption="Razorpay · Verification is read-only">
      <DataTable
        rows={rows}
        search={(r) => [r.id, r.username, r.product, r.paymentId].join(' ')}
        filters={{
          Payment: (r) => r.payment,
          Delivery: (r) => r.delivery,
          Refund: (r) => r.refund,
        }}
        columns={[
          {
            label: 'Order ID',
            cell: (r) => (
              <button className="link mono" onClick={() => set(r.id)}>
                {r.id}
              </button>
            ),
          },
          { label: 'Player', cell: (r) => r.username },
          { label: 'Product', cell: (r) => r.product },
          { label: 'Total', cell: (r) => inr(r.total) },
          { label: 'Payment', cell: (r) => <Badge value={r.payment} /> },
          { label: 'Delivery', cell: (r) => <Badge value={r.delivery} /> },
          { label: 'Refund', cell: (r) => <Badge value={r.refund} /> },
        ]}
      />
      {selected && (
        <Modal drawer title={id} close={() => set('')}>
          <OrderActions order={selected} />
        </Modal>
      )}
    </Page>
  )
}
