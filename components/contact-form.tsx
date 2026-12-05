'use client'

import { createCustomer, createSupplier, updateCustomer, updateSupplier } from '@/app/actions/contacts'
import type { ActionResult } from '@/app/actions/cash'
import { Field, SubmitButton, TextAreaField } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { useActionState } from 'react'

export type ContactKind = 'customer' | 'supplier'

export type ContactRecord = {
  id: number
  name: string
  extraName: string | null
  contactPerson: string | null
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
  openingBalance: number | null
}

type ContactFormProps = {
  kind: ContactKind
  contact?: ContactRecord
}

type ContactAction = (previous: ActionResult | null, formData: FormData) => Promise<ActionResult>

const SAVE_ACTIONS: Record<ContactKind, { create: ContactAction; update: ContactAction }> = {
  customer: { create: createCustomer, update: updateCustomer },
  supplier: { create: createSupplier, update: updateSupplier },
}

const COPY: Record<ContactKind, { extraLabel: string; extraField: string; createLabel: string; updateLabel: string }> = {
  customer: {
    extraLabel: 'Business name',
    extraField: 'businessName',
    createLabel: 'Add customer',
    updateLabel: 'Save customer',
  },
  supplier: {
    extraLabel: 'Company name',
    extraField: 'companyName',
    createLabel: 'Add supplier',
    updateLabel: 'Save supplier',
  },
}

export function ContactForm({ kind, contact }: ContactFormProps) {
  const [result, formAction] = useActionState(
    contact ? SAVE_ACTIONS[kind].update : SAVE_ACTIONS[kind].create,
    null,
  )
  const copy = COPY[kind]
  const idPrefix = `${kind}-${contact?.id ?? 'new'}`

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      {contact ? <input type="hidden" name="id" value={contact.id} /> : null}

      <Field id={`${idPrefix}-name`} name="name" label="Name" defaultValue={contact?.name} required />
      <Field
        id={`${idPrefix}-extra`}
        name={copy.extraField}
        label={copy.extraLabel}
        defaultValue={contact?.extraName}
      />
      {kind === 'supplier' ? (
        <Field
          id={`${idPrefix}-contact-person`}
          name="contactPerson"
          label="Contact person"
          defaultValue={contact?.contactPerson}
        />
      ) : null}
      <Field
        id={`${idPrefix}-email`}
        name="email"
        type="email"
        inputMode="email"
        label="Email"
        defaultValue={contact?.email}
      />
      <Field id={`${idPrefix}-phone`} name="phone" type="tel" inputMode="tel" label="Phone" defaultValue={contact?.phone} />
      <Field id={`${idPrefix}-address`} name="address" label="Address" defaultValue={contact?.address} />
      <Field
        id={`${idPrefix}-opening`}
        name="openingBalance"
        type="number"
        inputMode="decimal"
        step="0.01"
        label="Opening balance"
        defaultValue={contact?.openingBalance ?? 0}
      />
      <div className="sm:col-span-2">
        <TextAreaField id={`${idPrefix}-notes`} name="notes" label="Notes" defaultValue={contact?.notes} />
      </div>

      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <SubmitButton label={contact ? copy.updateLabel : copy.createLabel} />
        <FormMessage result={result} />
      </div>
    </form>
  )
}
