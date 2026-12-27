import type { ReactNode } from 'react'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import type { z } from 'zod'
import type { LucideIcon } from 'lucide-react'
export interface Field<T extends FieldValues> {
  name: Path<T>
  label: string
  type?:
    'text' | 'password' | 'email' | 'number' | 'date' | 'checkbox' | 'textarea' | 'select' | 'otp'
  options?: readonly string[]
  placeholder?: string
  icon?: LucideIcon
  strength?: boolean
  wide?: boolean
  autoComplete?: string
  hide?: (v: T) => boolean
}
export interface FormProps<T extends FieldValues> {
  initial: T
  schema: z.ZodType<T>
  fields: Field<T>[]
  onSave: (values: T, form: UseFormReturn<T>) => Promise<unknown> | void
  submit: string
  icon?: LucideIcon
  split?: boolean
  extra?: (form: UseFormReturn<T>, values: T) => ReactNode
  disabled?: boolean
  danger?: boolean
}
export interface Column<T> {
  label: string
  cell: (row: T) => ReactNode
}
export interface TableProps<T> {
  rows: T[]
  columns: Column<T>[]
  search?: (row: T) => string
  placeholder?: string
  filters?: Record<string, (row: T) => string>
  tools?: ReactNode
  empty?: string
  initialSearch?: string
  pageSize?: number
}
