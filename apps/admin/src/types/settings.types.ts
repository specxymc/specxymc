import type { domains } from '@/utils/constants'
export interface Config {
  links: Record<(typeof domains)[number], string>
  maintenance: boolean
  banner: string
  rules: string
  faq: string
}
export interface Template {
  id: string
  subject: string
  body: string
}
