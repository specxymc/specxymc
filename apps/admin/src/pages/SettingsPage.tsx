import { useState } from 'react'
import { z } from 'zod'
import { Page } from '@/components/common/Page'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Form } from '@/components/common/Form'
import { useSession } from '@/hooks/useAuth'
import { usePermissions } from '@/hooks/usePermissions'
import { domains, portal } from '@/utils/constants'
import { https } from '@/utils/validators'
import { execute } from '@/services/api'
import { ProfileSettingsForm } from '@/features/settings/ProfileSettingsForm'
import { EmailTemplatePreview } from '@/features/settings/EmailTemplatePreview'
import { links } from '@/features/settings/settings.service'
export function SettingsPage() {
  const [tab, set] = useState(0),
    can = usePermissions(),
    { config } = useSession()
  return (
    <Page title="Settings" caption={portal}>
      <div className="tabs">
        {['Profile & security', 'Portal config', 'Email templates'].map(
          (v, i) =>
            (i !== 2 || can('config')) && (
              <Button key={v} className={i === tab ? 'primary' : ''} onClick={() => set(i)}>
                {v}
              </Button>
            ),
        )}
      </div>
      {tab === 0 && <ProfileSettingsForm />}
      {tab === 2 && can('config') && <EmailTemplatePreview />}
      {tab === 1 && (
        <section className="panel stack">
          <div className="between">
            <h2>Network links</h2>
            <Badge value={config.maintenance ? 'Maintenance' : 'Online'} />
          </div>
          {config.maintenance && <p>{config.banner}</p>}
          <div className="row">
            {domains.map((d) => (
              <a href={config.links[d]} target="_blank" rel="noreferrer" className="btn" key={d}>
                {d} ↗
              </a>
            ))}
          </div>
          {can('config') && (
            <Form
              split
              initial={config.links}
              schema={z.record(z.enum(domains), https)}
              fields={domains.map((d) => ({ name: d, label: d }))}
              onSave={(v) => execute(() => links(v), 'Links updated')}
              submit="Save links"
            />
          )}
        </section>
      )}
    </Page>
  )
}
