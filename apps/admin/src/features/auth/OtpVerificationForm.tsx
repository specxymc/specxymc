import { useState, useEffect } from 'react'
import { z } from 'zod'
import { authApi } from './auth.service'
import { Form } from '@/components/common/Form'
import { sender } from '@/utils/constants'
import { useChallenge, type ChallengePurpose } from '@/store/authStore'
import { toast } from '@/hooks/useToast'
import { showCode, useFlow } from './useFlow'
import { Navigate } from 'react-router-dom'
export function OtpVerificationForm({
  onReset,
  title = 'Verify your email',
  expectedPurpose,
}: {
  onReset?: (token: string) => void
  title?: string
  expectedPurpose?: ChallengePurpose
}) {
  const { challenge: c, purpose, set } = useChallenge(),
    flow = useFlow()
  const [now, tick] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  if (!c || (expectedPurpose && purpose !== expectedPurpose))
    return <Navigate to="/login" replace />
  const left = Math.max(0, Math.ceil((c.expires - now) / 1000)),
    wait = Math.ceil((c.resendAt - now) / 1000)
  return (
    <>
      <div className="intro">
        <h1>{title}</h1>
        <p>
          Enter the code from {sender} sent to <strong>{c.email}</strong>.
        </p>
      </div>
      <Form
        key={c.challengeId}
        initial={{ code: '' }}
        schema={z.object({ code: z.string().regex(/^\d{6}$/, 'Enter all six digits.') })}
        fields={[{ name: 'code', type: 'otp', label: 'Verification code' }]}
        onSave={async (v) => {
          const result = await authApi.verify(c.challengeId, v.code)
          if (result.resetToken && onReset) {
            onReset(result.resetToken)
            set()
          } else await flow(result, '/verify-2fa')
        }}
        extra={() => (
          <div className="between">
            <span className="text-muted">
              {left
                ? 'Expires in ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
                : 'Code expired'}
            </span>
            <button
              type="button"
              disabled={wait > 0}
              className="link"
              onClick={async () => {
                try {
                  const next = await authApi.resend(c.challengeId)
                  set(next, purpose)
                  showCode(next)
                } catch (e) {
                  toast((e as Error).message, 'error')
                }
              }}
            >
              Resend code{wait > 0 ? ' (' + wait + 's)' : ''}
            </button>
          </div>
        )}
        disabled={!left}
        submit="Verify code"
      />
    </>
  )
}
