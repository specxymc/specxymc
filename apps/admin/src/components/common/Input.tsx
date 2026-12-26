import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import type { InputHTMLAttributes } from 'react'
import type { LucideIcon } from 'lucide-react'
export function Input({
  icon: Icon,
  type,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon }) {
  const [show, set] = useState(false)
  return (
    <span className="input-wrap">
      {Icon && <Icon className="leading-icon" />}
      <input
        {...props}
        type={show ? 'text' : type}
        className={(Icon ? 'with-icon ' : '') + (type === 'password' ? 'secret' : '')}
        step={type === 'number' ? 'any' : undefined}
      />
      {type === 'password' && (
        <button
          type="button"
          className="eye"
          aria-label={show ? 'Hide password' : 'Show password'}
          onClick={() => set(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </button>
      )}
    </span>
  )
}
