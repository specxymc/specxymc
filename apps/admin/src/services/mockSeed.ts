import type { Database, Account } from '@/types/api.types'
import { domains, roles, site, channels, sender, categories } from '@/utils/constants'
import { initialMatrix } from '@/utils/permissions'
import { day } from '@/utils/formatDate'
export const uid = () => crypto.randomUUID()
export const time = (minutes = 0) => new Date(Date.now() - minutes * 60000).toISOString()
export async function digest(value: string, salt: string) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(value), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 },
    key,
    256,
  )
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}
export async function seed(): Promise<Database> {
  const accounts: Account[] = []
  for (const [name, username, role, email] of [
    ['Aarav Sen', 'Astra', 'Owner', 'owner@example.test'],
    ['Mira Roy', 'MiraMoon', 'Mod', 'mod@example.test'],
  ] as const) {
    const salt = uid()
    accounts.push({
      name,
      username,
      role,
      email,
      salt,
      hash: await digest('Crystal!2026', salt),
      twoFactor: false,
      notifications: true,
      state: 'active',
      invited: true,
    })
  }
  const servers: Database['servers'] = ['Survival', 'Earth', 'Lifesteal', 'Skyblock'].map(
    (name, i) => ({
      name,
      id: uid(),
      version: '1.21.4',
      capacity: 500,
      players: [312, 246, 189, 97][i],
      tps: [20, 19.9, 19.8, 20][i],
      cpu: 32 + 9 * i,
      ram: 67 - i * 7,
      uptime: [19, 12, 8, 26][i] + 'd 6h',
      status: 'Online',
    }),
  )
  const players: Database['players'] =
    'VoidWalker PixelSage CedarJay NeonNova MossyFox ArcLight EnderRay Quartz AshenWolf RedstoneKai MapleLeaf GlowBerry Luna Solstice Kairo Ether StormSky SkyMiner ObsidianCat Atlas Whisp Ember SnowGolem RuneBlade Zed Echo StoneRow Axolotl Zinnia CopperHead FoxTrot Citrine'
      .split(' ')
      .map((username, i) => ({
        id: uid(),
        username,
        edition: i % 3 ? 'Java' : 'Bedrock',
        rank: ['Mythic', 'VIP', 'Member', 'Elite'][i % 4],
        realm: i % 5 === 3 ? 'Offline' : servers[i % 4].name,
        balance: 6700 + i * 157,
        alts: i === 0 ? ['Quartz'] : [],
        notes: i === 0 ? ['MiraMoon · Shared household flagged for review.'] : [],
      }))
  const punishments: Database['punishments'] = players
    .slice(0, 15)
    .map(({ id, username }, i) => ({
      id: uid(),
      playerId: id,
      username,
      action: i % 3 === 1 ? 'Perm Ban' : i % 3 === 2 ? 'Mute' : 'Warn',
      reason: ['Repeated spam', 'Unauthorized client', 'Abusive language'][i % 3],
      hours: i % 3 === 2 ? 1 : 0,
      actor: 'MiraMoon',
      created: time(i * 70 + 3),
      status: i % 3 === 1 ? 'Active' : i % 3 === 2 ? 'Expired' : 'Logged',
    }))
  const products: Database['products'] = [
    'Mythic rank',
    'Galaxy crate',
    'Eclipse keys',
    'Stardust trail',
    'Explorer bundle',
    'Holiday pack',
  ].map((title, i) => ({
    id: uid(),
    title,
    category: categories[i],
    price: [1299, 399, 149, 249, 899, 699][i],
    discount: i === 4 ? 20 : 0,
    active: true,
    commands: 'rewards grant {player} ' + title.split(' ')[0].toLowerCase(),
    perks: [
      'Mythic prefix & flight',
      'Rare loot',
      'Five keys',
      'Particle effect',
      'Starter kit',
      'Seasonal items',
    ][i],
  }))
  const orders: Database['orders'] = Array.from({ length: 260 }, (_, i) => {
    const p = products[i % 6]
    return {
      id: 'order_DEMO' + (8931 - i),
      username: players[i % players.length].username,
      product: p.title,
      total: Math.round(p.price * (1 - p.discount / 100) * 100) / 100,
      created: time(i * 80 + 2),
      payment: i % 11 === 6 ? 'Pending' : i % 19 === 7 ? 'Failed' : 'Verified',
      paymentId: 'pay_DEMO' + (9419 - i),
      delivery: i % 11 === 6 || i % 19 === 7 ? 'Waiting' : i % 9 === 2 ? 'Failed' : 'Delivered',
      refund: i === 9 ? 'Refunded' : 'None',
      deliveries: 1,
    }
  })
  const tickets: Database['tickets'] = players
    .slice(0, 12)
    .map(({ username }, i) => ({
      id: 'SP-' + (843 - i),
      username,
      email: username.toLowerCase() + '@example.test',
      subject: [
        'Rank missing after purchase',
        'Unable to join Earth',
        'Report a player',
        'Lost inventory',
      ][i % 4],
      category: ['Store', 'Access', 'Report', 'Gameplay'][i % 4],
      status: i > 8 ? 'Closed' : i === 5 ? 'Waiting' : 'Open',
      priority: i < 2 ? 'Urgent' : i < 5 ? 'High' : 'Normal',
      assignee: i % 2 ? 'MiraMoon' : 'Unassigned',
      messages: [
        {
          author: username,
          created: time(i * 92 + 15),
          body: [
            'I paid for Mythic but my prefix has not updated. Can you check?',
            'I get disconnected when I enter the portal.',
            'A player was spamming chat near spawn.',
            'My items disappeared after a restart.',
          ][i % 4],
          internal: false,
        },
      ],
    }))
  const templates = [
    'Welcome',
    'Email Verification OTP',
    'Password Reset OTP',
    'Account Approved',
    'Account Rejected',
    'Ticket Reply',
    'Appeal Decision',
    'Order Receipt',
  ].map((id, i) => ({
    id,
    subject: [
      'Welcome to SpecxyMC',
      'Verify your email',
      'Reset your password',
      'Your access is ready',
      'Your access request',
      'Your support ticket',
      'Your appeal update',
      'Thanks for your order',
    ][i],
    body:
      'Hi {{name}},\n\n' +
      [
        'Your email is verified. We will let you know when your account is approved.',
        'Your verification code is {{code}}. It expires in 5 minutes.',
        'Enter {{code}} to reset your password. It expires in 5 minutes.',
        'Your staff access has been approved. Sign in to get started.',
        'Your request was declined. {{message}}',
        'Our team replied to your ticket.\n\n{{message}}',
        'We reviewed your appeal. {{message}}',
        'Your payment has been verified. {{message}}',
      ][i],
  }))
  return {
    accounts,
    sessions: [],
    challenges: [],
    resets: [],
    attempts: {},
    servers,
    players,
    punishments,
    products,
    orders,
    tickets,
    templates,
    coupons: [
      {
        id: uid(),
        code: 'AMETHYST',
        kind: 'Percent',
        discount: 15,
        minimum: 500,
        expiry: day(new Date(Date.now() + 30 * 86400000)),
        limit: 200,
        used: 34,
        active: true,
      },
    ],
    appeals: punishments
      .filter((p) => p.status === 'Active')
      .map((p) => ({
        id: uid(),
        username: p.username,
        email: p.username + '@example.test',
        punishmentId: p.id,
        context: p.action + ' · ' + p.reason + ' · ' + p.actor,
        statement: 'I was using a performance mod. Please check the server replay.',
        evidence:
          'Survival • spawn [122, 64, -76]\n[Guard] Movement check failed × 4\n[Staff] Replay flagged for client review',
        status: 'Pending',
        reply: '',
      })),
    staff: roles.map((role, i) => ({
      id: uid(),
      role,
      username: ['Astra', 'Orion', 'Misty', 'Forge', 'Topaz', 'MiraMoon', 'Solar'][i],
      name: ['Aarav Sen', 'Neel Das', 'Sia Joshi', 'Ishaan Rao', 'Tim Ray', 'Mira Roy', 'Kavya K'][
        i
      ],
      joined: '2025-08-12',
      bio: 'Keeping the network fun and fair.',
      socials: '',
      active: true,
      contributions: [
        { id: uid(), category: 'Events', description: 'Winter festival', date: '2025-12-22' },
      ],
    })),
    approvals: ['Indigo', 'Frost'].map((username, i) => ({
      id: uid(),
      username,
      name: ['Ari Shah', 'Ben Smith'][i],
      email: username + '@example.test',
      verified: time(17 + i * 36),
      status: 'Pending',
      role: 'Helper',
      reason: '',
    })),
    announcements: [
      {
        id: uid(),
        title: 'The Crystal Caverns are open',
        tags: 'Events, Survival',
        body: 'Explore the caves beneath spawn for rare drops.',
        published: true,
        pinned: true,
      },
    ],
    changelogs: [
      {
        id: uid(),
        version: '2.8.0',
        added: 'Crystal Caverns',
        improved: 'Spawn protection',
        fixed: 'Crate key delivery',
        removed: 'Winter lobby',
        published: true,
      },
    ],
    logs: Array.from({ length: 50 }, (_, i) => {
      const k = i % 4
      return {
        id: uid(),
        channel: channels[k],
        actor: ['MiraMoon', 'Store', sender, 'Network'][k],
        role: k ? 'System' : 'Mod',
        action: ['Warn', 'Deliver', 'Ticket Reply', 'Realm restart'][k],
        target: [players[i % 32].username, orders[i].id, 'm***@example.test', 'Survival'][k],
        created: time(5 + i * 14),
        severity: i % 8 === 0 ? 'Warning' : 'Info',
        metadata: ['Spam', 'Attempt 1', 'Email accepted', 'Scheduled'][k],
        status: ['Logged', 'Delivered', 'Delivered', 'Online'][k],
      }
    }),
    config: {
      links: Object.fromEntries(
        domains.map((d) => [d, 'https://' + (d === 'Home' ? '' : d.toLowerCase() + '.') + site]),
      ) as Database['config']['links'],
      maintenance: false,
      banner: 'Maintenance in progress. Please check back shortly.',
      rules: 'Play fair and respect other players.',
      faq: 'Missing a rank? Open a store ticket with your order ID.',
    },
    roles: structuredClone(initialMatrix),
  }
}
