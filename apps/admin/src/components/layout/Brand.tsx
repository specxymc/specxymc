import { useState } from 'react'
export function Brand() {
  const [missing, set] = useState(false)
  return (
    <div className="brand">
      {missing ? (
        <svg viewBox="0 0 230 76" aria-label="SPECXY" role="img">
          <defs>
            <linearGradient id="gem" x2="0%" y2="100%">
              <stop stopColor="#fff" />
              <stop offset=".55" stopColor="#e879f9" />
              <stop offset="1" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          <text
            x="115"
            y="56"
            fill="url(#gem)"
            textAnchor="middle"
            fontWeight="1000"
            fontSize="54"
            letterSpacing="-2"
            fontStyle="italic"
          >
            SPECXY
          </text>
        </svg>
      ) : (
        <img src="/images/logo.png" alt="SpecxyMC" onError={() => set(true)} />
      )}
      <div className="brand-label">
        <i />
        Admin portal
        <i />
      </div>
    </div>
  )
}
