import type { Realm } from '@/types/admin.types'
import { Link } from 'react-router-dom'
import { Badge } from '../common/Badge'
export function ServerHealthCard({ realms }: { realms: Realm[] }) {
  return (
    <section className="panel">
      <div className="between">
        <h2>Realm health</h2>
        <Link to="/servers">All servers →</Link>
      </div>
      {realms.map((s) => (
        <div key={s.id} className="between py-3 border-t border-white/5">
          <span className="font-medium">{s.name}</span>
          <div className="row">
            <small>
              {s.players} online · {s.tps} TPS
            </small>
            <Badge value={s.status} />
          </div>
        </div>
      ))}
    </section>
  )
}
