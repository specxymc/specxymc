import { useRef } from 'react'
export function OtpInput({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  function change(i: number, raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 6)
    if (raw && !digits) return
    const start = digits.length === 6 ? 0 : Math.min(i, value.length)
    onChange(
      (value.slice(0, start) + digits + value.slice(start + (digits.length || 1))).slice(0, 6),
    )
    refs.current[Math.min(start + digits.length, 5)]?.focus()
  }
  return (
    <div className="grid grid-cols-6 gap-2">
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          aria-label={'Digit ' + (i + 1)}
          ref={(el) => {
            refs.current[i] = el
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          className="otp"
          value={value[i] || ''}
          onFocus={(e) => e.target.select()}
          onChange={(e) => change(i, e.target.value)}
          onPaste={(e) => {
            e.preventDefault()
            change(i, e.clipboardData.getData('text'))
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value[i] && i) {
              e.preventDefault()
              change(i - 1, '')
            }
          }}
        />
      ))}
    </div>
  )
}
