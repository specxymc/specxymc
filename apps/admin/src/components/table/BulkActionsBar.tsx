import type { ReactNode } from 'react'
export function BulkActionsBar({ children }: { children: ReactNode }) {
  return <div className="row p-4">{children}</div>
}
