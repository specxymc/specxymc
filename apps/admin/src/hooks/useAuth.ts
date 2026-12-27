import { useSuspenseQuery } from '@tanstack/react-query'
import { authApi } from '@/features/auth/auth.service'
import { query } from '@/services/api'
export const useAuth = () =>
  useSuspenseQuery({ queryKey: ['session'], queryFn: authApi.session, refetchInterval: 60000 }).data
export function useSession() {
  const session = useAuth()
  if (!session) throw new Error('Sign in to continue.')
  return session
}
export async function signOut() {
  await authApi.logout()
  query.clear()
  location.replace('/login')
}
