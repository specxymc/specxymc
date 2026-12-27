import { z } from 'zod'
export const required = z.string().trim().min(1, 'Required').max(200)
export const paragraph = z.string().trim().min(1, 'Required').max(5000)
export const username = z
  .string()
  .regex(/^[a-zA-Z0-9_]{3,16}$/, 'Use 3–16 letters, numbers or underscores.')
export const email = z.email('Enter a valid email address.').toLowerCase()
export const password = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(128)
  .regex(/[A-Z]/, 'Include an uppercase letter.')
  .regex(/[a-z]/, 'Include a lowercase letter.')
  .regex(/[0-9]/, 'Include a number.')
export const confirm = { password, confirm: z.string() }
export const match = (v: { password: string; confirm: string }) => v.password === v.confirm
export const mismatch = { message: 'Passwords do not match.', path: ['confirm'] }
export const price = z.number({ error: 'Enter an amount.' }).min(0).max(10000000).multipleOf(0.01)
export const https = z
  .url({ protocol: /^https$/ })
  .refine(
    (v) => URL.canParse(v) && !new URL(v).username && !new URL(v).password,
    'Use a public HTTPS URL.',
  )
