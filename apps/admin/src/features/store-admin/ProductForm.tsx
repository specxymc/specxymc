import { z } from 'zod'
import { Form } from '@/components/common/Form'
import type { Product } from '@/types/store.types'
import { categories } from '@/utils/constants'
import { required, price } from '@/utils/validators'
import { inr } from '@/utils/formatPrice'
import { execute } from '@/services/api'
import { products } from './storeAdmin.service'
export function ProductForm({ row, close }: { row?: Product; close: () => void }) {
  return (
    <Form<Omit<Product, 'id'>>
      split
      initial={
        row || {
          title: '',
          category: 'Ranks',
          price: 99,
          discount: 0,
          active: true,
          commands: '',
          perks: '',
        }
      }
      schema={z.object({
        title: required,
        category: z.enum(categories),
        price,
        discount: z.number().int().min(0).max(100),
        commands: z.string().max(2000),
        perks: z.string().max(2000),
        active: z.boolean(),
      })}
      fields={[
        { name: 'title', label: 'Title' },
        { name: 'category', type: 'select', label: 'Category', options: categories },
        { name: 'price', label: 'Price (INR)', type: 'number' },
        { name: 'discount', label: 'Discount (%)', type: 'number' },
        { name: 'commands', label: 'Delivery commands', type: 'textarea' },
        { name: 'perks', type: 'textarea', label: 'Perks' },
        { name: 'active', label: 'Active', type: 'checkbox' },
      ]}
      extra={(_, v) => (
        <div className="inset">
          <small>Store preview · {v.category}</small>
          <h2 className="break-words">{v.title || 'Product title'}</h2>
          <p className="whitespace-pre-line">{v.perks}</p>
          <strong className="text-gold">
            {inr((v.price || 0) * (1 - (v.discount || 0) / 100))}
          </strong>
          {v.discount > 0 && <span className="text-pink"> · {v.discount}% off</span>}
        </div>
      )}
      onSave={(v) => execute(() => products.save(v, row?.id), 'Product saved', close)}
      submit="Save product"
    />
  )
}
