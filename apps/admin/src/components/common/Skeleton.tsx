export function Skeleton() {
  return (
    <div aria-label="Loading" className="p-6 grid gap-4 animate-pulse">
      <div className="bg-elevated w-1/3 rounded-lg h-10" />
      <div className="bg-surface rounded-xl h-48" />
      <div className="bg-surface rounded-xl h-64" />
    </div>
  )
}
