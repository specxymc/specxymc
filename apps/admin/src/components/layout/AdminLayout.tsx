import { Outlet, useLocation } from 'react-router-dom'
import { Suspense, useEffect } from 'react'
import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import { useUI } from '@/store/uiStore'
import { useNotifications } from '@/store/notificationStore'
import { Skeleton } from '../common/Skeleton'
import { ErrorMessage } from '../common/ErrorMessage'
import { MobileMenu } from './MobileMenu'
import { Topbar } from './Topbar'
export function AdminLayout() {
  const location = useLocation()
  useEffect(() => {
    useUI.setState({ menu: false, search: false })
    useNotifications.setState({ open: false })
    window.scrollTo(0, 0)
  }, [location])
  return (
    <>
      <MobileMenu />
      <div className="workspace">
        <Topbar />
        <main>
          <QueryErrorResetBoundary>
            {({ reset }) => (
              <ErrorBoundary key={location.key} onReset={reset} FallbackComponent={ErrorMessage}>
                <Suspense fallback={<Skeleton />}>
                  <Outlet />
                </Suspense>
              </ErrorBoundary>
            )}
          </QueryErrorResetBoundary>
        </main>
      </div>
    </>
  )
}
