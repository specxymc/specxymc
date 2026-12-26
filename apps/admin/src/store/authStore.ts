import { create } from 'zustand'
import type { Challenge } from '@/types/admin.types'
export const useChallenge = create<{ challenge?: Challenge; set: (c?: Challenge) => void }>(
  (set) => ({ set: (challenge) => set({ challenge }) }),
)
