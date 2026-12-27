import { ChevronRight } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { navigation } from '@/routes/routePaths'
export function Breadcrumb() {
  const { pathname } = useLocation()
  const current = navigation.find((n) => n.path === pathname)
  return (
    <div className="row hidden md:flex">
      <span className="text-muted">{current?.group || 'Players'}</span>
      <ChevronRight className="text-muted" />
      {current?.label || 'Profile'}
    </div>
  )
}
