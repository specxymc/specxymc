import { Search } from 'lucide-react'
import { Input } from '../common/Input'
export function TableSearch({
  value,
  set,
  placeholder = 'Search…',
}: {
  value: string
  set: (s: string) => void
  placeholder?: string
}) {
  return (
    <div className="grow min-w-40">
      <Input
        icon={Search}
        aria-label="Search records"
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  )
}
