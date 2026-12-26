import { authApi } from './auth.service'
import type { Outcome } from '@/types/admin.types'
import { toast } from '@/hooks/useToast'
export async function loginDemo(
  index: number,
  flow: (result: Outcome, path: string) => Promise<void>,
) {
  try {
    await flow(
      await authApi.login({
        email: index ? 'mod@example.test' : 'owner@example.test',
        password: 'Crystal!2026',
        remember: false,
      }),
      '/verify-2fa',
    )
  } catch {
    toast('Demo sign-in failed. Use your updated password or try again later.', 'error')
  }
}
