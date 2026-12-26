import { NavLink, Link } from 'react-router-dom'
import { LogOut, X } from 'lucide-react'
import { navigation } from '@/routes/routePaths'
import { usePermissions } from '@/hooks/usePermissions'
import { useSession, signOut } from '@/hooks/useAuth'
import { useUI } from '@/store/uiStore'
import { Brand } from './Brand'
import { Avatar } from '../common/Avatar'
import { toast } from '@/hooks/useToast'
export function Sidebar() {
  const can = usePermissions(),
    { user } = useSession()
  const links = navigation.filter((n) => can(n.permission))
  return (
    <aside className="sidebar">
      <Link to="/">
        <Brand />
      </Link>
      <button
        aria-label="Close navigation"
        className="absolute top-3 right-3 lg:hidden"
        onClick={() => useUI.setState({ menu: false })}
      >
        <X />
      </button>
      <nav>
        {links.map(({ path, label, icon: Icon, group }, i) => (
          <div key={path}>
            {links[i - 1]?.group !== group && <h4>{group}</h4>}
            <NavLink to={path} end={path !== '/players'}>
              <Icon />
              {label}
            </NavLink>
          </div>
        ))}
      </nav>
      <footer className="between">
        <Link className="row text-white" to="/settings">
          <Avatar name={user.username} />
          <span>
            {user.username}
            <small className="block text-brand">{user.role}</small>
          </span>
        </Link>
        <button
          aria-label="Sign out"
          className="icon"
          onClick={() => signOut().catch(() => toast('Sign out failed. Retry.', 'error'))}
        >
          <LogOut />
        </button>
      </footer>
    </aside>
  )
}
