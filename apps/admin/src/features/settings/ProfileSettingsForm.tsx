import { z } from 'zod'
import { Form } from '@/components/common/Form'
import { Badge } from '@/components/common/Badge'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { useSession } from '@/hooks/useAuth'
import { required, username, confirm, match, mismatch } from '@/utils/validators'
import { dateTime } from '@/utils/formatDate'
import { execute, query } from '@/services/api'
import { toast } from '@/hooks/useToast'
import { profile, changePassword, revokeSession } from './settings.service'
export function ProfileSettingsForm() {
  const { user, devices } = useSession()
  return (
    <>
      <div className="tiles">
        <section className="panel stack">
          <h2>My profile</h2>
          <div className="row">
            <Badge value={user.role} />
            {user.email}
          </div>
          <Form
            initial={user}
            schema={z.object({
              name: required,
              username,
              twoFactor: z.boolean(),
              notifications: z.boolean(),
            })}
            fields={[
              { name: 'name', label: 'Full name' },
              { name: 'username', label: 'Minecraft username' },
              { name: 'twoFactor', label: 'Email two-factor authentication', type: 'checkbox' },
              { name: 'notifications', label: 'Show portal notifications', type: 'checkbox' },
            ]}
            onSave={(v) => execute(() => profile(v), 'Profile updated')}
            submit="Save profile"
          />
        </section>
        <section className="panel stack">
          <h2>Change password</h2>
          <p>Changing your password signs out all sessions.</p>
          <Form
            initial={{ current: '', password: '', confirm: '' }}
            schema={z.object({ current: z.string().min(1), ...confirm }).refine(match, mismatch)}
            fields={[
              {
                name: 'current',
                label: 'Current password',
                type: 'password',
                autoComplete: 'current-password',
              },
              {
                name: 'password',
                label: 'New password',
                type: 'password',
                autoComplete: 'new-password',
                strength: true,
              },
              {
                name: 'confirm',
                label: 'Confirm password',
                type: 'password',
                autoComplete: 'new-password',
              },
            ]}
            submit="Change password"
            onSave={async (v) => {
              await changePassword(v.current, v.password)
              query.setQueryData(['session'], null)
              toast('Password changed. Please sign in again.')
            }}
          />
        </section>
      </div>
      <section className="panel stack">
        <h2>Active sessions</h2>
        {devices.map((d) => (
          <div className="inset" key={d.id}>
            <div className="between">
              <strong>{dateTime(d.created)}</strong>
              {d.current ? (
                <Badge value="Current device" />
              ) : (
                <ConfirmDialog
                  danger
                  title="Revoke session?"
                  label="Revoke"
                  action={() => revokeSession(d.id)}
                  success="Session revoked"
                >
                  Sign out this device from your staff account?
                </ConfirmDialog>
              )}
            </div>
            <p className="text-xs mt-2">{d.agent}</p>
          </div>
        ))}
      </section>
    </>
  )
}
