import { useState } from 'react'
import { z } from 'zod'
import { Form } from '@/components/common/Form'
import { required, paragraph } from '@/utils/validators'
import { sender } from '@/utils/constants'
import { execute, useData } from '@/services/api'
import { templates, saveTemplate } from './settings.service'
export function EmailTemplatePreview() {
  const list = useData(templates),
    [id, set] = useState(''),
    t = list.find((t) => t.id === id) || list[0]
  if (!t) return <p>No templates available</p>
  const samples: Record<string, string> = {
    name: 'Mira',
    code: '••••••',
    message: 'Here is your update from the team.',
  }
  const render = (s: string) => s.replace(/{{(name|code|message)}}/g, (_, token) => samples[token])
  return (
    <section className="panel stack">
      <h2>Email templates</h2>
      <p>SpecxyMC Support &lt;{sender}&gt;</p>
      <select aria-label="Template" value={t.id} onChange={(e) => set(e.target.value)}>
        {list.map((t) => (
          <option key={t.id}>{t.id}</option>
        ))}
      </select>
      <Form
        key={t.id}
        initial={t}
        schema={z
          .object({ subject: required, body: paragraph })
          .refine((v) => !t.id.includes('OTP') || v.body.includes('{{code}}'), {
            path: ['body'],
            message: 'Include {{code}} in OTP templates.',
          })}
        fields={[
          { name: 'subject', label: 'Subject' },
          { name: 'body', label: 'Body', type: 'textarea' },
        ]}
        extra={(_, v) => (
          <>
            <p className="mono">{'{{name}} · {{code}} · {{message}}'}</p>
            <h3>HTML preview</h3>
            <div className="bg-void p-5 rounded-xl">
              <article className="max-w-lg mx-auto rounded-xl bg-surface p-7 border-t-4 border-purple-500">
                <img src="/images/logo.png" alt="SpecxyMC" className="w-32 mx-auto mb-5" />
                <h2 className="text-brand break-words">{render(v.subject)}</h2>
                <p className="whitespace-pre-wrap my-6 text-white">{render(v.body)}</p>
                <small>SpecxyMC Support · {sender}</small>
              </article>
            </div>
          </>
        )}
        submit="Save template"
        onSave={(v) => execute(() => saveTemplate(t.id, v), 'Template updated')}
      />
    </section>
  )
}
