import type { categories } from '@/utils/constants'
export interface Product {
  id: string
  title: string
  category: (typeof categories)[number]
  price: number
  discount: number
  commands: string
  perks: string
  active: boolean
}
export interface Coupon {
  id: string
  code: string
  kind: 'Percent' | 'Flat'
  discount: number
  minimum: number
  expiry: string
  limit: number
  used: number
  active: boolean
}
export interface Order {
  id: string
  username: string
  product: string
  total: number
  created: string
  payment: 'Verified' | 'Pending' | 'Failed'
  paymentId: string
  delivery: 'Delivered' | 'Failed' | 'Waiting'
  refund: 'None' | 'Requested' | 'Refunded'
  deliveries: number
}
