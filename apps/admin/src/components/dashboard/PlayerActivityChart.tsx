import { RevenueChart } from './RevenueChart'
import type { Overview } from '@/types/admin.types'
export function PlayerActivityChart({ series }: { series: Overview['series'] }) {
  return <RevenueChart players series={series} />
}
