import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '../common/Button'
export function Pagination({
  count,
  page,
  pages,
  set,
}: {
  count: number
  page: number
  pages: number
  set: (n: number) => void
}) {
  return (
    <footer className="between p-4 text-muted text-xs">
      <span>{count} records</span>
      <div className="row">
        <Button aria-label="Previous page" disabled={page === 1} onClick={() => set(page - 1)}>
          <ChevronLeft />
        </Button>
        {page} / {pages}
        <Button aria-label="Next page" disabled={page === pages} onClick={() => set(page + 1)}>
          <ChevronRight />
        </Button>
      </div>
    </footer>
  )
}
