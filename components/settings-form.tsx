'use client'

import { saveSettings } from '@/app/actions/settings'
import { Field, SubmitButton, TextAreaField } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { useActionState } from 'react'

type SettingsFormProps = {
  values: {
    name: string
    email: string
    phone: string
    address: string
    currency: string
    invoicePrefix: string
    vatPercent: number
  }
  canEdit: boolean
}

export function SettingsForm({ values, canEdit }: SettingsFormProps) {
  const [result, action] = useActionState(saveSettings, null)

  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <fieldset disabled={!canEdit} className="flex flex-col gap-4">
        <Field id="name" name="name" label="Business name" defaultValue={values.name} required />
        <Field id="email" name="email" label="Email" type="email" defaultValue={values.email} />
        <Field id="phone" name="phone" label="Phone" type="tel" defaultValue={values.phone} />
        <TextAreaField id="address" name="address" label="Address" defaultValue={values.address} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field id="currency" name="currency" label="Currency" defaultValue={values.currency} />
          <Field id="invoicePrefix" name="invoicePrefix" label="Invoice prefix" defaultValue={values.invoicePrefix} />
          <Field
            id="vatPercent"
            name="vatPercent"
            label="VAT %"
            type="number"
            inputMode="decimal"
            step="0.01"
            defaultValue={values.vatPercent}
          />
        </div>
      </fieldset>
      {canEdit ? (
        <div className="flex items-center gap-4">
          <SubmitButton label="Save settings" />
          <FormMessage result={result} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">You have view-only access to settings.</p>
      )}
    </form>
  )
}
