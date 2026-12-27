import type { Database, Method } from '@/types/api.types'
import type { Permission, Matrix } from '@/types/permission.types'
import type { Penalty } from '@/types/player.types'
import type { EventLog } from '@/types/log.types'
import { allowed, dependencies } from '@/utils/permissions'
import { roles } from '@/utils/constants'
import { day } from '@/utils/formatDate'
import { sessionId, authenticate, emailLog, fail, password } from './mockAuth'
import { digest, uid, time, seed } from './mockSeed'

const key = 'specxy.demo.v1'
const read: Record<string, Permission> = {
  players: 'players',
  punishments: 'players',
  orders: 'store',
  coupons: 'store',
  products: 'store',
  tickets: 'support',
  agents: 'support',
  appeals: 'support',
  approvals: 'approvals',
  staff: 'staff',
  announcements: 'content',
  changelogs: 'content',
  roles: 'roles',
  logs: 'logs',
  servers: 'servers',
  map: 'servers',
  templates: 'config',
}
const write: Record<string, Permission> = {
  players: 'moderate',
  products: 'catalog',
  coupons: 'catalog',
  orders: 'payments',
  tickets: 'reply',
  appeals: 'appeals',
  staff: 'directory',
  approvals: 'approvals',
  announcements: 'publish',
  changelogs: 'publish',
  banner: 'publish',
  roles: 'roles',
  servers: 'operate',
  templates: 'config',
  links: 'config',
}
function find<T extends { id: string }>(rows: T[], id: string) {
  return rows.find((v) => v.id === id) ?? fail('Record not found.', 'NOT_FOUND')
}
function overview(db: Database, can: (p: Permission) => boolean) {
  const online = db.servers.reduce((a, r) => a + r.players, 0)
  const live = db.servers.filter((s) => s.status === 'Online')
  const orders = db.orders.filter((o) => o.payment === 'Verified' && o.refund !== 'Refunded')
  const revenue = (date: string) =>
    can('store')
      ? orders
          .filter((o) => day(new Date(o.created)).startsWith(date))
          .reduce((a, o) => a + o.total, 0)
      : null
  return {
    online,
    revenue: revenue(day().slice(0, 7)),
    tickets: can('support') ? db.tickets.filter((t) => t.status === 'Open').length : null,
    appeals: can('support') ? db.appeals.filter((a) => a.status === 'Pending').length : null,
    approvals: can('approvals') ? db.approvals.filter((a) => a.status === 'Pending').length : null,
    tps: live.reduce((a, s) => a + s.tps, 0) / (live.length || 1),
    series: Array.from({ length: 14 }, (_, i) => {
      const date = day(new Date(Date.now() - (13 - i) * 86400000))
      return {
        date,
        players:
          i === 13 ? online : [472, 532, 390, 588, 613, 540, 727, 490, 606, 530, 645, 805, 712][i],
        revenue: revenue(date),
      }
    }),
    realms: can('servers') ? db.servers : [],
    activity: can('logs') ? db.logs.filter((l) => l.channel === 'Admin audit').slice(0, 5) : [],
  }
}
async function handle(db: Database, method: Method, url: string, input: object) {
  const [, area, kind, id, op, child] = url.split('/').map(decodeURIComponent)
  const current = db.sessions.find((s) => s.id === sessionId())
  const user = current && db.accounts.find((a) => a.email === current.email)
  if (area === 'auth') return authenticate(db, [kind, id].filter(Boolean).join('/'), input, user)
  if (!user || user.state !== 'active') fail('Session expired.', 'SESSION_EXPIRED')
  const can = (p: Permission) => db.roles[user.role].includes(p)
  const access = method === 'GET' ? read[kind] : write[kind]
  if (access && !can(access)) fail('Access denied.', 'FORBIDDEN')
  for (const p of db.punishments)
    if (p.status === 'Active' && p.hours && Date.parse(p.created) + p.hours * 3600000 < Date.now())
      p.status = 'Expired'
  if (method === 'GET') {
    if (kind === 'dashboard') return overview(db, can)
    if (kind === 'map') return { status: 'Online', checked: time() }
    if (kind === 'players' && id) {
      const player = find(db.players, id)
      const orders = db.orders.filter(
        (o) => o.username === player.username && o.payment === 'Verified',
      )
      return {
        ...player,
        history: db.punishments.filter((p) => p.playerId === id),
        orderCount: orders.length,
        spent: orders.reduce((n, o) => n + o.total, 0),
      }
    }
    if (kind === 'staff' && op === 'contributions') return find(db.staff, id).contributions
    if (kind === 'agents') return db.staff.filter((s) => s.active).map((s) => s.username)
    if (access) return db[kind as keyof Database]
    fail('Unknown resource.', 'NOT_FOUND')
  }
  const log = (
    action: string,
    target: string,
    metadata: string,
    status = 'Success',
    channel: EventLog['channel'] = 'Admin audit',
  ) => {
    db.logs.unshift({
      id: uid(),
      channel,
      actor: user.username,
      role: user.role,
      action,
      target,
      metadata,
      status,
      created: time(),
      severity: /Ban|delete|reject|refund/i.test(action) ? 'Warning' : 'Info',
    })
  }
  const b = input as Record<string, string>
  function patch<T extends object>(record: T, changes: object, action: string, target: string) {
    const before = record as Record<string, unknown>
    const diff = Object.entries(changes)
      .filter(([k, v]) => before[k] !== v)
      .map(([k, v]) => k + ': ' + JSON.stringify(before[k]) + ' → ' + JSON.stringify(v))
      .join(', ')
    Object.assign(record, changes)
    log(action, target, diff || 'No changes')
  }
  function edit<T extends { id: string }>(rows: T[], rowId: string, defaults: object = {}) {
    if (method === 'POST') {
      const row = { ...defaults, ...input, id: uid() } as T
      rows.unshift(row)
      log('Create ' + kind, row.id, JSON.stringify(input))
      return row
    }
    const row = find(rows, rowId)
    if (method === 'DELETE') {
      rows.splice(rows.indexOf(row), 1)
      log('Delete ' + kind, row.id, 'Removed')
      return
    }
    patch(row, input, 'Update ' + kind, row.id)
    return row
  }
  switch (kind) {
    case 'products':
      return edit(db.products, id)
    case 'coupons':
      if (b.code && db.coupons.some((c) => c.code === b.code && c.id !== id))
        fail('Code already exists.', 'CONFLICT')
      return edit(db.coupons, id, { used: 0 })
    case 'announcements':
      return edit(db.announcements, id)
    case 'changelogs':
      if (b.version && db.changelogs.some((c) => c.version === b.version && c.id !== id))
        fail('Version already exists.', 'CONFLICT')
      return edit(db.changelogs, id)
    case 'staff':
      if (op === 'contributions') return edit(find(db.staff, id).contributions, child)
      return edit(db.staff, id, { contributions: [] })
    case 'templates':
      patch(find(db.templates, id), input, 'Edit template', id)
      return
    case 'links':
      patch(db.config.links, input, 'Update links', 'Portal')
      return
    case 'banner':
      patch(db.config, input, 'Network content', 'Portal')
      return
    case 'profile':
      if (
        db.accounts.some((a) => a !== user && a.username.toLowerCase() === b.username.toLowerCase())
      )
        fail('Minecraft name is already registered.', 'CONFLICT')
      patch(user, input, 'Update profile', user.username)
      return
    case 'password':
      if ((await digest(b.current, user.salt)) !== user.hash) fail('Current password is incorrect.')
      await password(db, user, b.password)
      log('Change password', user.username, 'All sessions revoked')
      return
    case 'sessions': {
      if (method !== 'DELETE' || !id) fail('Unknown operation.', 'NOT_FOUND')
      const target = db.sessions.find((s) => s.email === user.email && s.device === id)
      if (!target) fail('Session not found.', 'NOT_FOUND')
      if (target.id === sessionId()) fail('Use Sign out to end the current session.', 'INVALID')
      db.sessions = db.sessions.filter((s) => s !== target)
      log('Revoke session', user.username, 'Device ' + id)
      return
    }
    case 'roles': {
      const matrix = input as Matrix
      for (const role of roles) {
        if (
          matrix[role].some(
            (p) =>
              !allowed(role, p) || (dependencies[p] && !matrix[role].includes(dependencies[p])),
          )
        )
          fail('Invalid permission assignment.')
      }
      patch(db.roles, { ...matrix, Owner: db.roles.Owner }, 'Update permissions', 'Role matrix')
      return
    }
    case 'players': {
      const player = find(db.players, id)
      if (op === 'notes') {
        player.notes.unshift(user.username + ' · ' + b.body)
        log('Staff note', player.username, 'Note added')
        return
      }
      const { action, hours, reason } = input as Penalty
      const bans = db.punishments.filter(
        (p) => p.playerId === id && p.status === 'Active' && p.action.includes('Ban'),
      )
      if (action === 'Unban' && !bans.length) fail('This player has no active ban.')
      if (action.includes('Ban') && bans.length) fail('Player is already banned.')
      if (action === 'Unban') bans.forEach((p) => (p.status = 'Revoked'))
      if (action === 'Kick' || action.includes('Ban')) player.realm = 'Offline'
      db.punishments.unshift({
        action,
        hours,
        reason,
        id: uid(),
        playerId: id,
        username: player.username,
        actor: user.username,
        created: time(),
        status: action.includes('Ban') || action === 'Mute' ? 'Active' : 'Logged',
      })
      log(action, player.username, reason + (hours ? ' · ' + hours + 'h' : ''))
      return
    }
    case 'orders': {
      const order = find(db.orders, id)
      if (order.payment !== 'Verified' || order.refund !== 'None') fail('This order is ineligible.')
      if (op === 'refund') patch(order, { refund: 'Requested' }, 'Request refund', id)
      else {
        patch(order, { delivery: 'Delivered', deliveries: order.deliveries + 1 }, 'Redeliver', id)
        log('Redeliver', id, order.product, 'Delivered', 'Store delivery')
      }
      return
    }
    case 'tickets': {
      const t = find(db.tickets, id)
      if (op === 'messages') {
        t.messages.push({
          author: user.username,
          created: time(),
          body: b.body,
          internal: Boolean(b.internal),
        })
        if (!b.internal) {
          t.status = 'Waiting'
          emailLog(db, t.email, 'Ticket Reply')
        }
        log(b.internal ? 'Internal note' : 'Ticket reply', id, 'Message added')
      } else patch(t, input, 'Update ticket', id)
      return
    }
    case 'appeals': {
      const a = find(db.appeals, id)
      if (['Approved', 'Denied'].includes(a.status)) fail('Appeal already closed.')
      patch(a, input, 'Review appeal', a.username)
      if (a.status === 'Approved') {
        const p = find(db.punishments, a.punishmentId)
        if (p.status === 'Active') patch(p, { status: 'Revoked' }, 'Unban', a.username)
      }
      emailLog(db, a.email, 'Appeal Decision')
      return
    }
    case 'approvals': {
      const a = find(db.approvals, id)
      if (
        a.status !== 'Pending' ||
        (user.role !== 'Owner' && ['Owner', 'Manager'].includes(b.role))
      )
        fail('Invalid approval.', 'FORBIDDEN')
      patch(a, input, b.status + ' account', a.username)
      const account = db.accounts.find((u) => u.email === a.email)
      if (account) {
        account.state = b.status === 'Approved' ? 'active' : 'rejected'
        account.role = a.role
      }
      emailLog(db, a.email, 'Account ' + a.status)
      return
    }
    case 'servers': {
      if (!op)
        return edit(db.servers, id, {
          status: 'Offline',
          players: 0,
          ram: 0,
          cpu: 0,
          tps: 0,
          uptime: '—',
        })
      const s = find(db.servers, id)
      if (op === 'maintenance') {
        const active = s.status === 'Maintenance'
        patch(
          s,
          {
            status: active ? 'Online' : 'Maintenance',
            players: 0,
            tps: active ? 20 : 0,
            uptime: '0m',
          },
          'Maintenance',
          s.name,
        )
      } else log('Broadcast', s.name, b.message)
      log(op, s.name, b.message, 'Accepted', 'Server events')
      return
    }
    default:
      fail('Unknown operation.', 'NOT_FOUND')
  }
}
// Serialize read-modify-write cycles across tabs on the same origin when Web Locks are available.
export async function simulate(method: Method, url: string, input: object = {}) {
  await new Promise((resolve) => setTimeout(resolve, 120))
  const run = async () => {
    const stored = localStorage.getItem(key)
    const db: Database = stored ? JSON.parse(stored) : await seed()
    try {
      return await handle(db, method, url, input)
    } finally {
      localStorage.setItem(key, JSON.stringify(db))
    }
  }
  return navigator.locks ? navigator.locks.request(key, run) : run()
}
