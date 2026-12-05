'use client'

import { saveDashboardLayout } from '@/app/actions/dashboard'
import { DASHBOARD_SECTIONS } from '@/lib/dashboard/sections'
import { useState, useTransition } from 'react'

export function LayoutMenu({ hidden }: { hidden: string[] }) {
  const [selected, setSelected] = useState(() => new Set(hidden))
  const [message, setMessage] = useState('')
  const [pending, startTransition] = useTransition()

  function toggle(key: string, visible: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (visible) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function save() {
    startTransition(async () => {
      const result = await saveDashboardLayout([...selected])
      setMessage(result.ok ? 'Layout saved.' : (result.error ?? 'Could not save the layout.'))
    })
  }

  return (
    <details className="bg-surface rounded-xl border border-border">
      <summary className="cursor-pointer px-4 py-2 text-sm font-medium">Customize dashboard</summary>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 text-sm text-muted-foreground">Choose which sections you see. This is saved for your account only.</legend>
          {DASHBOARD_SECTIONS.map((section) => (
            <label key={section.key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!selected.has(section.key)}
                onChange={(event) => toggle(section.key, event.target.checked)}
                className="size-4 accent-primary"
              />
              {section.label}
            </label>
          ))}
        </fieldset>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={pending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {pending ? 'Saving\u2026' : 'Save layout'}
          </button>
          <p role="status" className="text-sm text-muted-foreground">
            {message}
          </p>
        </div>
      </div>
    </details>
  )
}
