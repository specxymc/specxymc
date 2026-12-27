import { useNavigate } from 'react-router-dom'
import { useChallenge, type ChallengePurpose } from '@/store/authStore'
import { mock } from '@/utils/constants'
import { query } from '@/services/api'
import { toast } from '@/hooks/useToast'
import type { Outcome, Challenge } from '@/types/admin.types'
const purposeByPath: Record<string, ChallengePurpose> = {
  '/register': 'signup',
  '/forgot-password': 'reset',
  '/verify-2fa': 'login',
}
export function showCode(c: Challenge) {
  if (mock && c.demoCode) toast('Demo OTP · ' + c.demoCode, 'otp')
}
export function useFlow() {
  const navigate = useNavigate(),
    set = useChallenge((s) => s.set)
  return async (outcome: Outcome, verifyPath: string) => {
    if (outcome.challenge) {
      showCode(outcome.challenge)
      set(outcome.challenge, purposeByPath[verifyPath])
      navigate(verifyPath)
      return
    }
    set()
    if (outcome.status === 'active') {
      await query.resetQueries()
      navigate('/', { replace: true })
    }
    if (outcome.status === 'pending') navigate('/pending-approval', { replace: true })
    if (outcome.status === 'rejected')
      throw new Error('Account request declined. Please contact support.')
  }
}
