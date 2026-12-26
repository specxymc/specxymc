import { useEffect, useState } from 'react'
export function useDebounce(value: string) {
  const [debounced, set] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => set(value), 160)
    return () => clearTimeout(timer)
  }, [value])
  return debounced
}
