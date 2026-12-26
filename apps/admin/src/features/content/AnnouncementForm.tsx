import { z } from 'zod'
import { Form } from '@/components/common/Form'
import { required, paragraph } from '@/utils/validators'
import { execute } from '@/services/api'
import type { Post } from '@/types/content.types'
import { announcements, banner } from './content.service'
import { useSession } from '@/hooks/useAuth'
export function AnnouncementForm({ row, close }: { row?: Post; close: () => void }) {
  return (
    <Form
      initial={row || { title: '', tags: '', body: '', published: false, pinned: false }}
      schema={z.object({
        title: required,
        tags: required,
        body: paragraph,
        published: z.boolean(),
        pinned: z.boolean(),
      })}
      fields={[
        { name: 'title', label: 'Title' },
        { name: 'tags', label: 'Category tags', placeholder: 'Events, Survival' },
        { name: 'body', label: 'Post', type: 'textarea' },
        { name: 'published', label: 'Publish on save', type: 'checkbox' },
        { name: 'pinned', label: 'Pin to top', type: 'checkbox' },
      ]}
      submit="Save post"
      onSave={(v) => execute(() => announcements.save(v, row?.id), 'Post saved', close)}
    />
  )
}
export function NetworkContent({ close }: { close: () => void }) {
  const { config } = useSession()
  return (
    <Form
      initial={config}
      schema={z.object({
        maintenance: z.boolean(),
        banner: required,
        rules: paragraph,
        faq: paragraph,
      })}
      fields={[
        { name: 'maintenance', label: 'Enable maintenance banner', type: 'checkbox' },
        { name: 'banner', label: 'Banner message' },
        { name: 'rules', label: 'Server rules', type: 'textarea' },
        { name: 'faq', label: 'FAQ', type: 'textarea' },
      ]}
      submit="Save network content"
      onSave={(v) => execute(() => banner(v), 'Network content updated', close)}
    />
  )
}
