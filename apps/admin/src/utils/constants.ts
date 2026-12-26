export const mock = (import.meta.env.VITE_USE_MOCK_API ?? 'true') === 'true'
export const sender = import.meta.env.VITE_SUPPORT_EMAIL || 'support@specxy.net'
export const site = import.meta.env.VITE_SITE_DOMAIN || 'specxy.net'
export const portal = import.meta.env.VITE_APP_DOMAIN || 'admin.specxy.net'
export const roles = ['Owner', 'Manager', 'Admin', 'Dev', 'Sr. Mod', 'Mod', 'Helper'] as const
export const actions = ['Warn', 'Mute', 'Kick', 'Temp Ban', 'Perm Ban', 'Unban'] as const
export const categories = [
  'Ranks',
  'Crates',
  'Keys',
  'Cosmetics',
  'Bundles',
  'Special Offers',
] as const
export const domains = ['Home', 'Store', 'Map', 'Support', 'Staff', 'Logs'] as const
export const channels = ['Admin audit', 'Store delivery', 'Email & OTP', 'Server events'] as const
