import { z } from 'zod'
import { Form } from '@/components/common/Form'
import type { Coupon } from '@/types/store.types'
import { price } from '@/utils/validators'
import { execute } from '@/services/api'
import { coupons } from './storeAdmin.service'
export function CouponForm({ row, close }: { row?: Coupon; close: () => void }) {
  return (
    <Form<Omit<Coupon, 'id' | 'used'>>
      split
      initial={
        row || {
          code: '',
          kind: 'Percent',
          discount: 10,
          minimum: 0,
          limit: 100,
          expiry: '',
          active: true,
        }
      }
      schema={z
        .object({
          code: z
            .string()
            .trim()
            .toUpperCase()
            .regex(/^[A-Z0-9_-]{3,32}$/, 'Use 3–32 letters, digits, _ or -'),
          kind: z.enum(['Percent', 'Flat']),
          discount: price.positive(),
          minimum: price,
          expiry: z.iso.date(),
          limit: z
            .number()
            .int()
            .min(Math.max(1, row?.used || 0)),
          active: z.boolean(),
        })
        .refine((v) => v.kind === 'Flat' || v.discount <= 100, {
          path: ['discount'],
          message: 'Maximum 100%',
        })}
      fields={[
        { name: 'code', label: 'Code' },
        { name: 'kind', label: 'Discount type', type: 'select', options: ['Percent', 'Flat'] },
        { name: 'discount', label: 'Discount', type: 'number' },
        { name: 'minimum', label: 'Minimum spend (INR)', type: 'number' },
        { name: 'expiry', label: 'Expiry', type: 'date' },
        { name: 'limit', label: 'Usage limit', type: 'number' },
        { name: 'active', label: 'Active', type: 'checkbox' },
      ]}
      onSave={(v) => execute(() => coupons.save(v, row?.id), 'Coupon saved', close)}
      submit="Save coupon"
    />
  )
}
