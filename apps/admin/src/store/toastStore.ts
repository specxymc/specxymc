import { create } from 'zustand'
export const useToasts = create<{ items: { id: number; message: string; kind: string }[] }>(() => ({
  items: [],
}))
let seq = 0
export function dismiss(id: number) {
  useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) }))
}
export function toast(message: string, kind = 'success') {
  const id = ++seq
  useToasts.setState((s) => ({ items: [...s.items, { id, message, kind }] }))
  setTimeout(() => dismiss(id), kind === 'otp' ? 20000 : 4500)
}
