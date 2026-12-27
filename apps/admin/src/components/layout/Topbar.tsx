import { Bell, Menu, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Suspense, useState } from 'react'
import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import { useUI } from '@/store/uiStore'
import { useNotifications } from '@/store/notificationStore'
import { useSession } from '@/hooks/useAuth'
import { usePermissions } from '@/hooks/usePermissions'
import { navigation } from '@/routes/routePaths'
import { Modal } from '../common/Modal'
import { Input } from '../common/Input'
import { Tooltip } from '../common/Tooltip'
import { Skeleton } from '../common/Skeleton'
import { ErrorMessage } from '../common/ErrorMessage'
import { Breadcrumb } from './Breadcrumb'
import { Demo } from './Demo'
import { useData } from '@/services/api'
import { dashboard } from '@/features/dashboard/dashboard.service'
export function Topbar() {
  const { config, user } = useSession(),
    search = useUI((s) => s.search),
    open = useNotifications((s) => s.open),
    can = usePermissions()
  const [term, set] = useState('')
  return (
    <header className="topbar between">
      <div className="row">
        <button
          className="lg:hidden"
          aria-label="Open navigation"
          onClick={() => useUI.setState({ menu: true })}
        >
          <Menu />
        </button>
        <Breadcrumb />
      </div>
      <div className="row">
        <Demo />
        {config.maintenance && <span className="text-gold">Maintenance</span>}
        <Tooltip text="Find a page or player">
          <button
            aria-label="Quick search"
            className="icon"
            onClick={() => {
              set('')
              useUI.setState({ search: true })
            }}
          >
            <Search />
          </button>
        </Tooltip>
        {user.notifications && (
          <button
            className="icon"
            aria-label="Notifications"
            onClick={() => useNotifications.setState({ open: true })}
          >
            <Bell />
          </button>
        )}
      </div>
      {search && (
        <Modal title="Quick search" close={() => useUI.setState({ search: false })}>
          <Input
            autoFocus
            icon={Search}
            aria-label="Quick search"
            value={term}
            onChange={(e) => set(e.target.value)}
            placeholder="Page or player…"
          />
          {term && can('players') && (
            <Link to={'/players?q=' + encodeURIComponent(term)}>Find player “{term}”</Link>
          )}
          {navigation
            .filter((n) => can(n.permission) && n.label.toLowerCase().includes(term.toLowerCase()))
            .map((n) => (
              <Link className="row" key={n.path} to={n.path}>
                <n.icon />
                {n.label}
              </Link>
            ))}
        </Modal>
      )}
      {open && <Notifications />}
    </header>
  )
}
function Notifications() {
  return (
    <Modal title="Notifications" close={() => useNotifications.setState({ open: false })}>
      <QueryErrorResetBoundary>
        {({ reset }) => (
          <ErrorBoundary onReset={reset} FallbackComponent={ErrorMessage}>
            <Suspense fallback={<Skeleton />}>
              <NotificationItems />
            </Suspense>
          </ErrorBoundary>
        )}
      </QueryErrorResetBoundary>
    </Modal>
  )
}
function NotificationItems() {
  const d = useData(dashboard)
  return (
    <>
      {d.tickets !== null && <Link to="/support/tickets">{d.tickets} open tickets</Link>}
      {d.appeals !== null && <Link to="/support/appeals">{d.appeals} pending appeals</Link>}
      {d.approvals !== null && <Link to="/staff/approvals">{d.approvals} access requests</Link>}
      <p>{d.realms.filter((r) => r.status !== 'Online').length} realms unavailable</p>
    </>
  )
}
