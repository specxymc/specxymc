import { Search, Radio, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePermissions } from '@/hooks/usePermissions'
import { useUI } from '@/store/uiStore'
import { Button } from '../common/Button'
export function QuickActions() {
  const can = usePermissions()
  return (
    <>
      {can('players') && (
        <Button onClick={() => useUI.setState({ search: true })}>
          <Search />
          Find player
        </Button>
      )}
      {can('operate') && can('servers') && (
        <Link className="btn" to="/servers">
          <Radio />
          Broadcast
        </Link>
      )}
      {can('content') && can('publish') && (
        <Link className="btn primary" to="/content/announcements?new=1">
          <Plus />
          New post
        </Link>
      )}
    </>
  )
}
