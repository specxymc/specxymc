import { Manager } from '@/components/common/Manager'
import { Badge } from '@/components/common/Badge'
import { usePermissions } from '@/hooks/usePermissions'
import { useData } from '@/services/api'
import { inr } from '@/utils/formatPrice'
import { ProductForm } from '@/features/store-admin/ProductForm'
import { products } from '@/features/store-admin/storeAdmin.service'
export function ProductsPage() {
  const rows = useData(products),
    can = usePermissions()
  return (
    <Manager
      title="Products"
      entity="product"
      rows={rows}
      manage={can('catalog')}
      editor={(close, row) => <ProductForm {...{ close, row }} />}
      remove={products.remove}
      search={(r) => r.title}
      filters={{ Category: (r) => r.category }}
      columns={[
        { label: 'Product', cell: (r) => <strong>{r.title}</strong> },
        { label: 'Category', cell: (r) => r.category },
        { label: 'Price', cell: (r) => inr(r.price * (1 - r.discount / 100)) },
        { label: 'Sale', cell: (r) => (r.discount ? <Badge value={r.discount + '% off'} /> : '—') },
        { label: 'Status', cell: (r) => <Badge value={r.active ? 'Active' : 'Hidden'} /> },
      ]}
    />
  )
}
