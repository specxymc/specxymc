import { Link, Outlet, useLocation, Navigate } from 'react-router-dom'
import { ArrowLeft, LifeBuoy, ShieldCheck } from 'lucide-react'
import { Brand } from './Brand'
import { Demo } from './Demo'
import { sender, site } from '@/utils/constants'
import { useAuth } from '@/hooks/useAuth'
import { useChallenge } from '@/store/authStore'
import { useEffect } from 'react'
export function AuthLayout() {
  const { pathname } = useLocation()
  const session = useAuth()
  useEffect(() => {
    const expected =
      pathname === '/register'
        ? 'signup'
        : pathname === '/forgot-password'
          ? 'reset'
          : pathname === '/verify-2fa'
            ? 'login'
            : undefined
    const state = useChallenge.getState()
    if (!expected || (state.purpose && state.purpose !== expected)) state.set()
  }, [pathname])
  if (session) return <Navigate to="/" replace />
  return (
    <main className="auth">
      <header className="between">
        <a href={'https://' + site}>
          <ArrowLeft />
          Back to {site}
        </a>
        <Demo />
      </header>
      <div className="auth-center">
        <section className={'auth-panel ' + (pathname === '/register' ? 'registration' : '')}>
          <Brand />
          <Outlet />
          {pathname !== '/login' && (
            <Link to="/login" className="back">
              <ArrowLeft />
              Back to sign in
            </Link>
          )}
        </section>
      </div>
      <footer className="between">
        <span>
          <ShieldCheck />
          SpecxyMC · Staff access only
        </span>
        <a href={'mailto:' + sender}>
          <LifeBuoy />
          Contact support
        </a>
      </footer>
    </main>
  )
}
