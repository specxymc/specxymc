import { Mail, LockKeyhole, ArrowRight, Crown, Shield } from 'lucide-react'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { Form } from '@/components/common/Form'
import { email } from '@/utils/validators'
import { mock } from '@/utils/constants'
import { authApi } from './auth.service'
import { useFlow } from './useFlow'
export function LoginForm() {
  const flow = useFlow()
  return (
    <>
      <div className="intro">
        <h1>Welcome back</h1>
        <p>Sign in to your staff account to continue.</p>
      </div>
      <Form
        initial={{ email: '', password: '', remember: false }}
        schema={z.object({
          email,
          password: z.string().min(1, 'Enter your password.'),
          remember: z.boolean(),
        })}
        fields={[
          {
            name: 'email',
            type: 'email',
            icon: Mail,
            label: 'Email address',
            placeholder: 'you@specxy.net',
            autoComplete: 'username',
          },
          {
            name: 'password',
            type: 'password',
            label: 'Password',
            icon: LockKeyhole,
            placeholder: 'Enter your password',
            autoComplete: 'current-password',
          },
        ]}
        extra={({ register }) => (
          <div className="between auth-options">
            <label className="check">
              <input type="checkbox" {...register('remember')} />
              Remember me
            </label>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
        )}
        onSave={async (v) => flow(await authApi.login(v), '/verify-2fa')}
        submit="Sign in"
        icon={ArrowRight}
      />
      <p className="auth-link">
        New to SpecxyMC? <Link to="/register">Create account</Link>
      </p>
      {mock && <DemoAccounts />}
    </>
  )
}
function DemoAccounts() {
  const flow = useFlow()
  return (
    <div className="demo-accounts">
      <span className="rule">Demo access</span>
      <div className="grid grid-cols-2 gap-3">
        {['Owner', 'Moderator'].map((v, i) => (
          <button
            key={v}
            type="button"
            className="btn"
            onClick={async () => {
              const { loginDemo } = await import('./demoLogin')
              await loginDemo(i, flow)
            }}
          >
            {i ? <Shield className="text-info" /> : <Crown className="text-gold" />}
            {v}
          </button>
        ))}
      </div>
    </div>
  )
}
