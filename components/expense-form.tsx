'use client'

import { createExpense } from '@/app/actions/expenses'
import { Field, SubmitButton, TextAreaField } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from '@/lib/payment-methods'
import Link from 'next/link'
import { useActionState, useEffect, useState } from 'react'

const CONTROL_CLASS =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary'

type ExpenseFormProps = {
  today: string
  hasCashAccount: boolean
}

export function ExpenseForm({ today, hasCashAccount }: ExpenseFormProps) {
  const [result, formAction] = useActionState(createExpense, null)
  const [formKey, setFormKey] = useState(0)

  useEffect(() => {
    if (result?.ok) setFormKey((key) => key + 1)
  }, [result])

  return (
    <form
      key={formKey}
      action={formAction}
      className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2"
    >
      <h2 className="text-xl text-foreground sm:col-span-2">New expense</h2>
      <Field id="expense-category" name="category" label="Category" required />
      <Field
        id="expense-amount"
        name="amount"
        type="number"
        inputMode="decimal"
        step="0.01"
        label="Amount"
        required
      />
      <Field id="expense-date" name="expenseDate" type="date" label="Date" defaultValue={today} required />
      <div className="flex flex-col gap-1">
        <label htmlFor="expense-method" className="text-sm font-medium text-foreground">
          Method
        </label>
        <select id="expense-method" name="method" defaultValue="cash" className={CONTROL_CLASS}>
          {PAYMENT_METHODS.map((option) => (
            <option key={option} value={option}>
              {PAYMENT_METHOD_LABELS[option]}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <TextAreaField id="expense-description" name="description" label="Description" />
      </div>
      {hasCashAccount ? null : (
        <p className="text-sm text-muted-foreground sm:col-span-2">
          Add a cash account on the{' '}
          <Link href="/cash" className="underline">
            Cash page
          </Link>{' '}
          before paying in cash.
        </p>
      )}
      <div className="flex justify-end sm:col-span-2">
        <SubmitButton label="Record expense" />
      </div>
      <div className="sm:col-span-2">
        <FormMessage result={result} />
      </div>
    </form>
  )
}
