import { useState } from 'react'
import { useDebounce } from '@/hooks/useDebounce'
import { usePagination } from '@/hooks/usePagination'
import type { TableProps } from '@/types/ui.types'
import { TableSearch } from '../table/TableSearch'
import { TableFilters } from '../table/TableFilters'
import { Pagination } from '../table/Pagination'
import { BulkActionsBar } from '../table/BulkActionsBar'
import { EmptyState } from './EmptyState'
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  search,
  filters = {},
  tools,
  placeholder,
  empty,
  initialSearch = '',
  pageSize = 10,
}: TableProps<T>) {
  const [term, setTerm] = useState(initialSearch),
    [selected, select] = useState<Record<string, string>>({})
  const text = useDebounce(term).trim().toLowerCase()
  const filtered = rows.filter(
    (r) =>
      (!search || search(r).toLowerCase().includes(text)) &&
      Object.entries(filters).every(([k, f]) => !selected[k] || f(r) === selected[k]),
  )
  const pager = usePagination(filtered, pageSize)
  return (
    <section className="panel flush">
      {(search || tools || Object.keys(filters).length > 0) && (
        <BulkActionsBar>
          {search && (
            <TableSearch
              value={term}
              placeholder={placeholder}
              set={(s) => {
                setTerm(s)
                pager.set(1)
              }}
            />
          )}
          {Object.entries(filters).map(([k, f]) => (
            <TableFilters
              key={k}
              label={k}
              options={[...new Set(rows.map(f))]}
              value={selected[k] || ''}
              set={(v) => {
                select({ ...selected, [k]: v })
                pager.set(1)
              }}
            />
          ))}
          {tools}
        </BulkActionsBar>
      )}
      <div className="overflow-x-auto">
        <table className="records">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.label}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pager.visible.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => (
                  <td key={c.label} data-label={c.label}>
                    <div>{c.cell(row)}</div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && <EmptyState message={empty} />}
      <Pagination {...pager} count={filtered.length} />
    </section>
  )
}
