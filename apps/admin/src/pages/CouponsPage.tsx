import { Manager } from '@/components/common/Manager'
import { Badge } from '@/components/common/Badge'
import { usePermissions } from '@/hooks/usePermissions'
import { useData } from '@/services/api'
import { inr } from '@/utils/formatPrice'
import { day } from '@/utils/formatDate'
import { CouponForm } from '@/features/store-admin/CouponForm'
import { coupons } from '@/features/store-admin/storeAdmin.service'
export function CouponsPage() {
  const rows = useData(coupons),
    can = usePermissions()
  return (
    <Manager
      title="Coupons"
      entity="coupon"
      rows={rows}
      manage={can('catalog')}
      editor={(close, row) => <CouponForm {...{ close, row }} />}
      remove={coupons.remove}
      search={(r) => r.code}
      columns={[
        { label: 'Code', cell: (r) => <code>{r.code}</code> },
        {
          label: 'Discount',
          cell: (r) => (r.kind === 'Flat' ? inr(r.discount) : r.discount + '%'),
        },
        { label: 'Min. spend', cell: (r) => inr(r.minimum) },
        { label: 'Expiry', cell: (r) => r.expiry },
        { label: 'Used', cell: (r) => r.used + ' / ' + r.limit },
        {
          label: 'Status',
          cell: (r) => (
            <Badge
              value={
                r.expiry < day()
                  ? 'Expired'
                  : r.used >= r.limit
                    ? 'Exhausted'
                    : r.active
                      ? 'Active'
                      : 'Disabled'
              }
            />
          ),
        },
      ]}
    />
  )
}
