export function TableFilters({
  label,
  options,
  value,
  set,
}: {
  label: string
  options: string[]
  value: string
  set: (s: string) => void
}) {
  return (
    <select aria-label={'Filter ' + label} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}</option>
      {options.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  )
}
