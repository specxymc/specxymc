import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form } from '@/components/common/Form'
import { z } from 'zod'
import { Mail } from 'lucide-react'
import { email, confirm, match, mismatch } from '@/utils/validators'
import { authApi } from './auth.service'
import { useFlow } from './useFlow'
import { useChallenge } from '@/store/authStore'
import { OtpVerificationForm } from './OtpVerificationForm'
import { toast } from '@/hooks/useToast'
export function ForgotPasswordForm() {
  const [token, set] = useState('')
  const { challenge, purpose } = useChallenge(),
    flow = useFlow(),
    navigate = useNavigate()
  if (token)
    return (
      <>
        <h1>Set new password</h1>
        <Form
          key="reset"
          initial={{ password: '', confirm: '' }}
          schema={z.object(confirm).refine(match, mismatch)}
          fields={[
            {
              name: 'password',
              label: 'New password',
              type: 'password',
              strength: true,
              autoComplete: 'new-password',
            },
            {
              name: 'confirm',
              label: 'Confirm password',
              type: 'password',
              autoComplete: 'new-password',
            },
          ]}
          onSave={async (v) => {
            await authApi.reset(token, v.password)
            toast('Password updated. Sign in with your new password.')
            navigate('/login', { replace: true })
          }}
          submit="Reset password"
        />
      </>
    )
  if (challenge && purpose === 'reset')
    return <OtpVerificationForm onReset={set} expectedPurpose="reset" />
  return (
    <>
      <div className="intro">
        <h1>Forgot password?</h1>
        <p>Request a six-digit code to reset your password.</p>
      </div>
      <Form
        initial={{ email: '' }}
        schema={z.object({ email })}
        fields={[{ name: 'email', label: 'Email address', type: 'email', icon: Mail }]}
        onSave={async (v) => flow(await authApi.forgot(v.email), '/forgot-password')}
        submit="Send reset code"
      />
    </>
  )
}
