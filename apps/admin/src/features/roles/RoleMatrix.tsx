import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/common/Button'
import { roles } from '@/utils/constants'
import { dependencies, permissions } from '@/utils/permissions'
import type { Permission, Role } from '@/types/permission.types'
import { execute, useData } from '@/services/api'
import { rolesApi, saveRoles } from './role.service'
import { PermissionToggle } from './PermissionToggle'
const keys = Object.keys(permissions) as Permission[]
const schema = z.record(z.enum(roles), z.array(z.enum(keys)))
export function RoleMatrix() {
  const rows = useData(rolesApi),
    form = useForm({ defaultValues: { roles: rows } })
  const matrix = form.watch('roles')
  function toggle(role: Role, p: Permission) {
    const current = matrix[role],
      parent = dependencies[p]
    const next = current.includes(p)
      ? current.filter((k) => k !== p && dependencies[k] !== p)
      : [...new Set([...current, p, ...(parent ? [parent] : [])])]
    form.setValue('roles', { ...matrix, [role]: next }, { shouldDirty: true })
  }
  return (
    <form
      className="stack"
      onSubmit={form.handleSubmit(async (v) => {
        if (await execute(() => saveRoles(schema.parse(v.roles)), 'Permissions saved'))
          form.reset(v)
      })}
    >
      <div className="panel flush !overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Permission</th>
              {roles.map((r) => (
                <th key={r}>{r}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keys.map((p) => (
              <tr key={p}>
                <td className="sticky left-0 bg-surface">{permissions[p]}</td>
                {roles.map((r) => (
                  <td key={r}>
                    <PermissionToggle
                      role={r}
                      permission={p}
                      checked={matrix[r].includes(p)}
                      toggle={() => toggle(r, p)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row">
        <Button
          type="submit"
          className="primary"
          disabled={!form.formState.isDirty || form.formState.isSubmitting}
        >
          Save permissions
        </Button>
        <Button onClick={() => form.reset()}>Discard</Button>
      </div>
    </form>
  )
}
