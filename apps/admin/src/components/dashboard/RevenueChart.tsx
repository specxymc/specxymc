import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import type { Overview } from '@/types/admin.types'
import { inr } from '@/utils/formatPrice'
export function RevenueChart({
  series,
  players = false,
}: {
  series: Overview['series']
  players?: boolean
}) {
  const id = players ? 'players' : 'revenue',
    color = players ? '#22d3ee' : '#d075ff'
  return (
    <section className="panel">
      <div className="between">
        <h2>{players ? 'Player activity' : 'Store revenue'}</h2>
        <small>{players ? 'Peak online' : 'INR · Razorpay'}</small>
      </div>
      <div className="h-60">
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={1}
          minHeight={1}
          initialDimension={{ width: 400, height: 210 }}
        >
          <AreaChart data={series} margin={{ left: -10, right: 12, top: 12, bottom: 0 }}>
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop
                  offset="100%"
                  stopColor={players ? '#8b5cf6' : '#a855f7'}
                  stopOpacity={0.01}
                />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#35274b" vertical={false} strokeDasharray="3 4" />
            <XAxis
              dataKey="date"
              tickFormatter={(s) => s.slice(8) + '/' + s.slice(5, 7)}
              stroke="#968aaf"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              minTickGap={16}
            />
            <YAxis
              fontSize={11}
              stroke="#968aaf"
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => (players ? String(v) : '₹' + (v >= 1000 ? v / 1000 + 'k' : v))}
            />
            <Tooltip
              contentStyle={{
                background: '#211736',
                border: '1px solid #56416e',
                borderRadius: 10,
              }}
              formatter={(v) => (players ? String(v) : inr(Number(v)))}
            />
            <Area
              type="monotone"
              dataKey={id}
              stroke={color}
              fill={'url(#' + id + ')'}
              strokeWidth={2.5}
              animationDuration={450}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
