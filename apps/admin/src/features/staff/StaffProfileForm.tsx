import { z } from 'zod'
import { Form } from '@/components/common/Form'
import { roles } from '@/utils/constants'
import { required, username } from '@/utils/validators'
import { execute } from '@/services/api'
import type { Staff } from '@/types/staff.types'
import { day } from '@/utils/formatDate'
import { staff } from './staff.service'
export function StaffProfileForm({ row, close }: { row?: Staff; close: () => void }) {
  return (
    <Form<Omit<Staff, 'id' | 'contributions'>>
      initial={
        row || {
          name: '',
          username: '',
          joined: day(),
          role: 'Helper',
          bio: '',
          socials: '',
          active: true,
        }
      }
      split
      schema={z.object({
        name: required,
        username,
        joined: z.iso.date(),
        role: z.enum(roles),
        bio: z.string().max(2000),
        socials: z.string().max(500),
        active: z.boolean(),
      })}
      fields={[
        { name: 'name', label: 'Name' },
        { name: 'username', label: 'Minecraft username' },
        { name: 'role', label: 'Public role', type: 'select', options: roles },
        { name: 'joined', type: 'date', label: 'Join date' },
        { name: 'bio', label: 'Bio', type: 'textarea', wide: true },
        { name: 'socials', label: 'Socials / Discord', wide: true },
        { name: 'active', type: 'checkbox', label: 'Active' },
      ]}
      onSave={(v) => execute(() => staff.save(v, row?.id), 'Profile saved', close)}
      submit="Save profile"
    />
  )
}
