import { Users, IndianRupee, MessagesSquare, Scale, UserRoundCheck, Activity } from 'lucide-react'
import { dashboard } from '@/features/dashboard/dashboard.service'
import { useData } from '@/services/api'
import { usePermissions } from '@/hooks/usePermissions'
import { Page } from '@/components/common/Page'
import { inr } from '@/utils/formatPrice'
import { useState } from 'react'
import { StatCard } from '@/components/dashboard/StatCard'
import { ServerHealthCard } from '@/components/dashboard/ServerHealthCard'
import { QuickActions } from '@/components/dashboard/QuickActions'
import { ActivityFeed } from '@/components/dashboard/ActivityFeed'
import { RevenueChart } from '@/components/dashboard/RevenueChart'
import { PlayerActivityChart } from '@/components/dashboard/PlayerActivityChart'
export function DashboardPage() {
  const d = useData(dashboard, 30000),
    can = usePermissions()
  const [days, set] = useState(14),
    series = d.series.slice(-days)
  return (
    <Page title="Network overview" caption="SpecxyMC • Dashboard" actions={<QuickActions />}>
      <div className="stats grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          value={d.online}
          title="Online players"
          icon={Users}
          color="#22d3ee"
          to={can('players') ? '/players' : undefined}
        />
        {can('store') && d.revenue !== null && (
          <StatCard
            value={inr(d.revenue)}
            title="Monthly store revenue"
            icon={IndianRupee}
            color="#fbbf24"
            to="/store/orders"
          />
        )}
        {can('support') && d.tickets !== null && (
          <StatCard
            value={d.tickets}
            title="Open tickets"
            icon={MessagesSquare}
            color="#a78bfa"
            to="/support/tickets"
          />
        )}
        {can('support') && d.appeals !== null && (
          <StatCard
            value={d.appeals}
            title="Pending ban appeals"
            icon={Scale}
            color="#f878a3"
            to="/support/appeals"
          />
        )}
        {can('approvals') && d.approvals !== null && (
          <StatCard
            value={d.approvals}
            title="Pending admin approvals"
            icon={UserRoundCheck}
            color="#e879f9"
            to="/staff/approvals"
          />
        )}
        <StatCard
          value={d.tps.toFixed(2) + ' TPS'}
          title="Server health"
          icon={Activity}
          color="#34d399"
          to={can('servers') ? '/servers' : undefined}
        />
      </div>
      <div className="between">
        <h2>Network analytics</h2>
        <div className="row">
          <select
            aria-label="Chart period"
            value={days}
            onChange={(e) => set(Number(e.target.value))}
          >
            <option value="7">Last 7 days</option>
            <option value="14">Last 14 days</option>
          </select>
        </div>
      </div>
      <div className="tiles">
        {can('store') && <RevenueChart series={series} />}
        <PlayerActivityChart series={series} />
      </div>
      <div className="tiles">
        {can('logs') && <ActivityFeed logs={d.activity} />}
        {can('servers') && <ServerHealthCard realms={d.realms} />}
      </div>
    </Page>
  )
}
