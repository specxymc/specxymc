import type { ReactNode } from 'react'
export function Page({
  title,
  caption,
  actions,
  children,
}: {
  title: string
  caption?: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="page">
      <header className="between">
        <div>
          <h1>{title}</h1>
          {caption && <p className="mt-1">{caption}</p>}
        </div>
        <div className="row">{actions}</div>
      </header>
      {children}
    </div>
  )
}
