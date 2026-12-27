import { create } from 'zustand'
export const useNotifications = create<{ open: boolean }>(() => ({ open: false }))
