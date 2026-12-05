'use client'

import { useActionState } from 'react'
import { createCashAccount } from '@/app/actions/cash'
import { FormMessage } from '@/components/form-message'

export function CashAccountForm() {
  const [result, formAction, isPending] = useActionState(createCashAccount, null)

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
      <h3 className="text-lg font-semibold text-foreground">Add cash account</h3>
      <div className="flex flex-col gap-1">
        <label htmlFor="cash-account-name" className="text-sm font-medium text-foreground">
          Account name
        </label>
        <input
          id="cash-account-name"
          name="name"
          required
          maxLength={100}
          autoComplete="off"
          className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
        />
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-60"
      >
        {isPending ? 'Saving...' : 'Add account'}
      </button>
      <FormMessage result={result} />
    </form>
  )
}
