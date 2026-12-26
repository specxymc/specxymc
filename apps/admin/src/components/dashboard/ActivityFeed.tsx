import { Link } from 'react-router-dom'
import type { EventLog } from '@/types/log.types'
import { Avatar } from '../common/Avatar'
import { dateTime } from '@/utils/formatDate'
import { EmptyState } from '../common/EmptyState'
export function ActivityFeed({ logs }: { logs: EventLog[] }) {
  return (
    <section className="panel">
      <div className="between">
        <h2>Recent activity</h2>
        <Link to="/logs">View audit →</Link>
      </div>
      {!logs.length && <EmptyState />}
      {logs.map((e) => (
        <div key={e.id} className="between border-t border-white/5 py-2">
          <div className="row">
            <Avatar name={e.actor} />
            <div>
              <strong>{e.actor}</strong> · {e.action}
              <p className="truncate max-w-52 text-xs">{e.target}</p>
            </div>
          </div>
          <small>{dateTime(e.created)}</small>
        </div>
      ))}
    </section>
  )
}
