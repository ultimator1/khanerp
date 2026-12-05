'use client'

import { useActionState } from 'react'
import { recordLedgerEntry } from '@/app/actions/cash'
import { FormMessage } from '@/components/form-message'
import { ENTRY_TYPES, ENTRY_TYPE_LABELS } from '@/lib/cash-constants'

type AccountOption = { id: number; name: string }

type LedgerEntryFormProps = {
  accounts: AccountOption[]
  today: string
}

export function LedgerEntryForm({ accounts, today }: LedgerEntryFormProps) {
  const [result, formAction, isPending] = useActionState(recordLedgerEntry, null)

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
      <h3 className="text-lg font-semibold text-foreground">Record ledger entry</h3>

      <div className="flex flex-col gap-1">
        <label htmlFor="ledger-account" className="text-sm font-medium text-foreground">
          Cash account
        </label>
        <select
          id="ledger-account"
          name="accountId"
          required
          defaultValue={accounts[0].id}
          className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="ledger-type" className="text-sm font-medium text-foreground">
          Entry type
        </label>
        <select
          id="ledger-type"
          name="entryType"
          required
          defaultValue="deposit"
          className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
        >
          {ENTRY_TYPES.map((type) => (
            <option key={type} value={type}>
              {ENTRY_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="ledger-amount" className="text-sm font-medium text-foreground">
          Amount
        </label>
        <input
          id="ledger-amount"
          name="amount"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          required
          className="rounded-md border border-border bg-background px-3 py-2 text-foreground tabular-nums"
        />
        <p className="text-xs text-muted-foreground">Opening balances may be zero. Other entries must be greater than zero.</p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="ledger-date" className="text-sm font-medium text-foreground">
          Date
        </label>
        <input
          id="ledger-date"
          name="entryDate"
          type="date"
          required
          defaultValue={today}
          className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="ledger-description" className="text-sm font-medium text-foreground">
          Description (optional)
        </label>
        <input
          id="ledger-description"
          name="description"
          maxLength={200}
          className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-60"
      >
        {isPending ? 'Saving...' : 'Save entry'}
      </button>
      <FormMessage result={result} />
    </form>
  )
}
