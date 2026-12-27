import {
  LayoutDashboard,
  Users,
  Gavel,
  Package,
  ShoppingBag,
  TicketPercent,
  MessagesSquare,
  Scale,
  Contact,
  UserRoundCheck,
  Megaphone,
  ScrollText,
  ShieldCheck,
  FileClock,
  Server,
  Settings2,
  type LucideIcon,
} from 'lucide-react'
import type { Permission } from '@/types/permission.types'
import { lazy, type ComponentType } from 'react'
export const navigation: {
  path: string
  icon: LucideIcon
  label: string
  group: string
  permission?: Permission
  component: ComponentType
}[] = [
  {
    path: '/',
    icon: LayoutDashboard,
    label: 'Dashboard',
    group: 'Overview',
    component: lazy(() =>
      import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
    ),
  },
  {
    path: '/players',
    icon: Users,
    label: 'Players',
    group: 'Overview',
    permission: 'players',
    component: lazy(() => import('@/pages/PlayersPage').then((m) => ({ default: m.PlayersPage }))),
  },
  {
    path: '/punishments',
    icon: Gavel,
    label: 'Punishments',
    group: 'Overview',
    permission: 'players',
    component: lazy(() =>
      import('@/pages/PunishmentsPage').then((m) => ({ default: m.PunishmentsPage })),
    ),
  },
  {
    path: '/store/products',
    icon: Package,
    label: 'Products',
    group: 'Store',
    permission: 'store',
    component: lazy(() =>
      import('@/pages/ProductsPage').then((m) => ({ default: m.ProductsPage })),
    ),
  },
  {
    path: '/store/orders',
    icon: ShoppingBag,
    label: 'Orders',
    group: 'Store',
    permission: 'store',
    component: lazy(() => import('@/pages/OrdersPage').then((m) => ({ default: m.OrdersPage }))),
  },
  {
    path: '/store/coupons',
    icon: TicketPercent,
    label: 'Coupons',
    group: 'Store',
    permission: 'store',
    component: lazy(() => import('@/pages/CouponsPage').then((m) => ({ default: m.CouponsPage }))),
  },
  {
    path: '/support/tickets',
    icon: MessagesSquare,
    label: 'Tickets',
    group: 'Community',
    permission: 'support',
    component: lazy(() => import('@/pages/TicketsPage').then((m) => ({ default: m.TicketsPage }))),
  },
  {
    path: '/support/appeals',
    icon: Scale,
    label: 'Ban appeals',
    group: 'Community',
    permission: 'support',
    component: lazy(() => import('@/pages/AppealsPage').then((m) => ({ default: m.AppealsPage }))),
  },
  {
    path: '/staff',
    icon: Contact,
    label: 'Staff directory',
    group: 'Community',
    permission: 'staff',
    component: lazy(() => import('@/pages/StaffPage').then((m) => ({ default: m.StaffPage }))),
  },
  {
    path: '/staff/approvals',
    icon: UserRoundCheck,
    label: 'Approvals',
    group: 'Community',
    permission: 'approvals',
    component: lazy(() =>
      import('@/pages/ApprovalsPage').then((m) => ({ default: m.ApprovalsPage })),
    ),
  },
  {
    path: '/content/announcements',
    icon: Megaphone,
    label: 'Announcements',
    group: 'Content',
    permission: 'content',
    component: lazy(() =>
      import('@/pages/AnnouncementsPage').then((m) => ({ default: m.AnnouncementsPage })),
    ),
  },
  {
    path: '/content/changelogs',
    icon: ScrollText,
    label: 'Changelogs',
    group: 'Content',
    permission: 'content',
    component: lazy(() =>
      import('@/pages/ChangelogsPage').then((m) => ({ default: m.ChangelogsPage })),
    ),
  },
  {
    path: '/roles',
    icon: ShieldCheck,
    label: 'Roles & permissions',
    group: 'System',
    permission: 'roles',
    component: lazy(() => import('@/pages/RolesPage').then((m) => ({ default: m.RolesPage }))),
  },
  {
    path: '/logs',
    icon: FileClock,
    label: 'Audit logs',
    group: 'System',
    permission: 'logs',
    component: lazy(() =>
      import('@/pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
    ),
  },
  {
    path: '/servers',
    icon: Server,
    label: 'Servers',
    group: 'System',
    permission: 'servers',
    component: lazy(() =>
      import('@/pages/ServerStatusPage').then((m) => ({ default: m.ServerStatusPage })),
    ),
  },
  {
    path: '/settings',
    icon: Settings2,
    label: 'Settings',
    group: 'System',
    component: lazy(() =>
      import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
    ),
  },
]
