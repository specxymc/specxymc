import {
  Controller,
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import type { FormProps } from '@/types/ui.types'
import { Input } from './Input'
import { OtpInput } from './OtpInput'
import { Button } from './Button'
import { Loader } from './Loader'
import { ApiError } from '@/services/api'
import { useEffect, useState, useId } from 'react'
export function Form<T extends FieldValues>({
  initial,
  schema,
  fields,
  onSave,
  submit,
  split,
  extra,
  disabled,
  danger,
  icon: Icon,
}: FormProps<T>) {
  const prefix = useId()
  const form = useForm<T>({ defaultValues: initial as DefaultValues<T> })
  const {
    register,
    formState: { isSubmitting, errors },
    handleSubmit,
  } = form
  const values = form.watch()
  const [wait, setWait] = useState(0)
  useEffect(() => {
    if (wait) {
      const id = setTimeout(() => setWait(wait - 1), 1000)
      return () => clearTimeout(id)
    }
  }, [wait])
  return (
    <form
      noValidate
      className="stack"
      onSubmit={handleSubmit(async (raw) => {
        const result = schema.safeParse(raw)
        if (!result.success) {
          for (const issue of [...result.error.issues].reverse())
            form.setError((issue.path[0] || 'root') as Path<T>, { message: issue.message })
          return
        }
        try {
          await onSave(result.data, form)
        } catch (e) {
          if (e instanceof ApiError) setWait(e.retryAfter)
          form.setError('root', {
            message: e instanceof Error ? e.message : 'Something went wrong.',
          })
        }
      })}
    >
      <div className={split ? 'form-grid' : 'stack'}>
        {fields.map(
          ({
            name,
            label,
            type = 'text',
            hide,
            options,
            icon,
            placeholder,
            strength,
            wide,
            autoComplete,
          }) => {
            if (hide?.(values)) return null
            const props = {
              ...register(name, { valueAsNumber: type === 'number' }),
              placeholder,
              autoComplete,
              'aria-label': label,
              'aria-invalid': !!errors[name],
            }
            return (
              <div key={name} className={wide ? 'col-span-full' : ''}>
                {type === 'checkbox' ? (
                  <label className="check">
                    <input type="checkbox" {...props} />
                    {label}
                  </label>
                ) : (
                  <>
                    <label className="label" htmlFor={prefix + name}>
                      {label}
                    </label>
                    {type === 'select' ? (
                      <select id={prefix + name} {...props}>
                        {options?.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    ) : type === 'textarea' ? (
                      <textarea id={prefix + name} rows={3} {...props} />
                    ) : type === 'otp' ? (
                      <Controller
                        name={name}
                        control={form.control}
                        render={({ field }) => (
                          <OtpInput value={field.value} onChange={field.onChange} />
                        )}
                      />
                    ) : (
                      <Input id={prefix + name} type={type} icon={icon} {...props} />
                    )}
                    {strength && <Strength value={values[name] || ''} />}
                  </>
                )}
                {errors[name] && <p className="error">{String(errors[name]?.message)}</p>}
              </div>
            )
          },
        )}
      </div>
      {extra?.(form, values)}
      {errors.root && (
        <p role="alert" className="error">
          {errors.root.message}
        </p>
      )}
      <Button
        className={danger ? 'danger' : 'primary'}
        disabled={disabled || isSubmitting || wait > 0}
        type="submit"
      >
        {isSubmitting && <Loader />}
        {wait ? 'Retry in ' + wait + 's' : submit}
        {Icon && <Icon />}
      </Button>
    </form>
  )
}
function Strength({ value }: { value: string }) {
  const n = [
    value.length >= 10,
    /[a-z]/.test(value) && /[A-Z]/.test(value),
    /\d/.test(value),
    /[^a-zA-Z0-9]/.test(value),
  ].filter(Boolean).length
  return (
    <div className="mt-2">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="h-1 flex-1 rounded"
            style={{ background: i > n ? '#36294a' : n < 3 ? '#fbbf24' : '#34d399' }}
          />
        ))}
      </div>
      <small>
        {value
          ? ['Weak', 'Weak', 'Fair', 'Good', 'Strong'][n]
          : '10+ characters, mixed case and a number'}
      </small>
    </div>
  )
}
