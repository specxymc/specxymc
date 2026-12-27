import { useParams, Link } from 'react-router-dom'
import { z } from 'zod'
import { Page } from '@/components/common/Page'
import { Form } from '@/components/common/Form'
import { Avatar } from '@/components/common/Avatar'
import { Badge } from '@/components/common/Badge'
import { usePermissions } from '@/hooks/usePermissions'
import { useData, execute } from '@/services/api'
import { player, note } from '@/features/players/player.service'
import { PunishmentModal } from '@/features/players/PunishmentModal'
import { paragraph } from '@/utils/validators'
import { inr } from '@/utils/formatPrice'
import { History } from './PunishmentsPage'
export function PlayerDetailsPage() {
  const { id } = useParams(),
    p = useData(player(id!)),
    can = usePermissions()
  return (
    <Page title={p.username} actions={<Link to="/players">← Players</Link>}>
      <section className="panel stack">
        <div className="row">
          <Avatar name={p.username} />
          <strong>{p.rank}</strong>
          <Badge value={p.edition} />
          <Badge value={p.realm} />
          <code className="break-all">{p.id}</code>
        </div>
        <p>
          {p.balance.toLocaleString()} coins · {p.orderCount} verified orders · {inr(p.spent)}
        </p>
        <p className={p.alts.length ? 'text-gold' : ''}>
          Linked accounts · {p.alts.join(', ') || 'No flags'}
        </p>
        {can('moderate') && <PunishmentModal player={p} />}
      </section>
      <div className="panel stack">
        <h2>Internal staff notes</h2>
        {p.notes.map((n, i) => (
          <p key={i}>{n}</p>
        ))}
        {can('moderate') && (
          <Form
            initial={{ body: '' }}
            schema={z.object({ body: paragraph })}
            fields={[{ name: 'body', label: 'New note' }]}
            onSave={async (v, form) => {
              if (await execute(() => note(p.id, v.body), 'Note added')) form.reset()
            }}
            submit="Add note"
          />
        )}
      </div>
      <h2>Punishment history</h2>
      <History rows={p.history} />
    </Page>
  )
}
