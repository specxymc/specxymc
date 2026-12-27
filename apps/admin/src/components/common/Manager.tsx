import { useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { TableProps } from '@/types/ui.types'
import { DataTable } from './DataTable'
import { ConfirmDialog } from './ConfirmDialog'
import { Button } from './Button'
import { Modal } from './Modal'
import { Page } from './Page'
export function Manager<T extends { id: string }>({
  title,
  entity,
  manage,
  editor,
  remove,
  actions,
  toolbar,
  children,
  ...table
}: TableProps<T> & {
  title: string
  entity: string
  manage: boolean
  editor: (close: () => void, row?: T) => ReactNode
  remove: (id: string) => Promise<unknown>
  actions?: (row: T) => ReactNode
  toolbar?: ReactNode
  children?: ReactNode
}) {
  const [params, update] = useSearchParams()
  const [selected, set] = useState<T | null | undefined>(params.has('new') ? null : undefined)
  function close() {
    set(undefined)
    if (params.has('new')) update({}, { replace: true })
  }
  return (
    <Page
      title={title}
      actions={
        <>
          {toolbar}
          {manage && (
            <Button className="primary" onClick={() => set(null)}>
              <Plus />
              New {entity}
            </Button>
          )}
        </>
      }
    >
      <DataTable
        {...table}
        columns={[
          ...table.columns,
          ...(manage || actions
            ? [
                {
                  label: 'Actions',
                  cell: (row: T) => (
                    <div className="row justify-end">
                      {actions?.(row)}
                      {manage && (
                        <>
                          <Button onClick={() => set(row)}>Edit</Button>
                          <ConfirmDialog
                            danger
                            title={'Delete ' + entity + '?'}
                            label="Delete"
                            action={() => remove(row.id)}
                            success="Deleted"
                          >
                            This removes the selected {entity} permanently.
                          </ConfirmDialog>
                        </>
                      )}
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />
      {manage && selected !== undefined && (
        <Modal title={(selected ? 'Edit ' : 'New ') + entity} close={close}>
          {editor(close, selected || undefined)}
        </Modal>
      )}
      {children}
    </Page>
  )
}
