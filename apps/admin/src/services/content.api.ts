import { resource, api } from './api'
import type { Post, Release } from '@/types/content.types'
import type { Config } from '@/types/settings.types'
export const announcements = resource<Post>('announcements')
export const changelogs = resource<Release>('changelogs')
export const banner = (data: Omit<Config, 'links'>) => api<void>('PUT', '/admin/banner', data)
