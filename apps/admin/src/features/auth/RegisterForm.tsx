import { Form } from '@/components/common/Form'
import { z } from 'zod'
import { mock } from '@/utils/constants'
import { email, required, username, confirm, match, mismatch } from '@/utils/validators'
import { authApi } from './auth.service'
import { useFlow } from './useFlow'
import { useChallenge } from '@/store/authStore'
import { OtpVerificationForm } from './OtpVerificationForm'
export function RegisterForm() {
  const flow = useFlow(),
    { challenge, purpose } = useChallenge()
  if (challenge && purpose === 'signup') return <OtpVerificationForm expectedPurpose="signup" />
  return (
    <>
      <div className="intro">
        <h1>Create account</h1>
        <p>Verify your email to request staff access.</p>
      </div>
      <Form
        split
        initial={{ name: '', username: '', email: '', password: '', confirm: '', invite: '' }}
        schema={z
          .object({ name: required, username, email, ...confirm, invite: z.string().trim() })
          .refine(match, mismatch)}
        fields={[
          { name: 'name', label: 'Full name', autoComplete: 'name' },
          { name: 'username', label: 'Minecraft username' },
          {
            name: 'email',
            label: 'Email address',
            type: 'email',
            wide: true,
            autoComplete: 'email',
          },
          {
            name: 'password',
            label: 'Password',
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
          {
            name: 'invite',
            label: 'Invite code (optional)',
            wide: true,
            placeholder: mock ? 'Demo invite • DEMO-STAFF' : 'Enter code',
          },
        ]}
        onSave={async ({ name, username, email, password, invite }) =>
          flow(await authApi.register({ name, username, email, password, invite }), '/register')
        }
        submit="Create account"
      />
    </>
  )
}
