import { TableFilters } from '@/components/table/TableFilters'
import { TableSearch } from '@/components/table/TableSearch'
import type { EventLog } from '@/types/log.types'
export const blank = { term: '', from: '', to: '', severity: '', action: '' }
export function LogFilters({
  rows,
  value: v,
  set,
}: {
  rows: EventLog[]
  value: typeof blank
  set: (v: typeof blank) => void
}) {
  return (
    <div className="row">
      <TableSearch value={v.term} set={(term) => set({ ...v, term })} />
      <input
        type="date"
        aria-label="From"
        max={v.to}
        value={v.from}
        onChange={(e) => set({ ...v, from: e.target.value })}
      />
      <input
        type="date"
        aria-label="To"
        min={v.from}
        value={v.to}
        onChange={(e) => set({ ...v, to: e.target.value })}
      />
      <TableFilters
        label="Severity"
        options={['Info', 'Warning', 'Critical']}
        value={v.severity}
        set={(severity) => set({ ...v, severity })}
      />
      <TableFilters
        label="Type"
        options={[...new Set(rows.map((r) => r.action))]}
        value={v.action}
        set={(action) => set({ ...v, action })}
      />
    </div>
  )
}
