import { Inbox } from 'lucide-react'
export function EmptyState({ message = 'No matching records' }: { message?: string }) {
  return (
    <div className="p-10 text-center text-muted">
      <Inbox className="mx-auto mb-3" />
      {message}
    </div>
  )
}
