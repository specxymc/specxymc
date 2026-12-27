import { useState } from 'react'
export function usePagination<T>(rows: T[], size: number) {
  const [index, set] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    page = Math.min(index, pages)
  return { page, pages, set, visible: rows.slice((page - 1) * size, page * size) }
}
