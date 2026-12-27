import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
export function StatCard({
  title,
  value,
  icon: Icon,
  color,
  to,
}: {
  title: string
  value: string | number
  icon: LucideIcon
  color: string
  to?: string
}) {
  const content = (
    <>
      <div className="between text-muted text-[13px]">
        {title}
        <span className="p-2 rounded-lg" style={{ color, backgroundColor: color + '1a' }}>
          <Icon />
        </span>
      </div>
      <h1>{value}</h1>
    </>
  )
  return to ? (
    <Link to={to} className="panel text-white">
      {content}
    </Link>
  ) : (
    <div className="panel">{content}</div>
  )
}
