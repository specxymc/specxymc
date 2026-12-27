import { resource, list, api } from './api'
import type { Product, Coupon, Order } from '@/types/store.types'
export const products = resource<Product>('products')
export const coupons = resource<Coupon>('coupons')
export const orders = list<Order[]>('orders')
export const fulfill = (id: string, action: 'redeliver' | 'refund') =>
  api<void>('POST', '/admin/orders/' + encodeURIComponent(id) + '/' + action)
