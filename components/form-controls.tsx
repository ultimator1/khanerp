'use client'

import { useFormStatus } from 'react-dom'

const INPUT_CLASS =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary'

type FieldProps = {
  id: string
  name: string
  label: string
  defaultValue?: string | number | null
  type?: 'text' | 'email' | 'tel' | 'number' | 'date'
  inputMode?: 'text' | 'decimal' | 'email' | 'tel'
  step?: string
  required?: boolean
}

export function Field({ id, name, label, defaultValue, type = 'text', inputMode, step, required }: FieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        inputMode={inputMode}
        step={step}
        required={required}
        defaultValue={defaultValue ?? undefined}
        className={INPUT_CLASS}
      />
    </div>
  )
}

type TextAreaFieldProps = {
  id: string
  name: string
  label: string
  defaultValue?: string | null
}

export function TextAreaField({ id, name, label, defaultValue }: TextAreaFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        rows={3}
        defaultValue={defaultValue ?? undefined}
        className={INPUT_CLASS}
      />
    </div>
  )
}

export function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
    >
      {pending ? 'Saving...' : label}
    </button>
  )
}
