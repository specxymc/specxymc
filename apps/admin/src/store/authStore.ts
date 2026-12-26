import { create } from 'zustand'
import type { Challenge } from '@/types/admin.types'
export type ChallengePurpose = 'signup' | 'login' | 'reset'
export const useChallenge = create<{
  challenge?: Challenge
  purpose?: ChallengePurpose
  set: (c?: Challenge, purpose?: ChallengePurpose) => void
}>((set) => ({ set: (challenge, purpose) => set({ challenge, purpose }) }))
