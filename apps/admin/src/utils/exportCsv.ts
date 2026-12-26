import type { EventLog } from '@/types/log.types'
export function exportCsv(rows: EventLog[]) {
  function escape(value: string) {
    const v = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value
    return '"' + v.replaceAll('"', '""') + '"'
  }
  const keys = Object.keys(rows[0]) as (keyof EventLog)[]
  const csv = [keys, ...rows.map((row) => keys.map((k) => row[k]))]
    .map((row) => row.map(escape).join(','))
    .join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  link.download = 'specxy-logs.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
