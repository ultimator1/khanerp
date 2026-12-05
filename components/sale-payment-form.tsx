'use client'

import { recordSalePayment } from '@/app/actions/sales'
import { Field, SubmitButton } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from '@/lib/payment-methods'
import { useActionState } from 'react'

type SalePaymentFormProps = {
  saleId: number
  due: number
}

export function SalePaymentForm({ saleId, due }: SalePaymentFormProps) {
  const [result, formAction] = useActionState(recordSalePayment, null)
  const idPrefix = `sale-payment-${saleId}`

  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="saleId" value={saleId} />
      <Field
        id={`${idPrefix}-amount`}
        name="amount"
        type="number"
        inputMode="decimal"
        step="0.01"
        label="Amount received"
        defaultValue={due}
        required
      />
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-method`} className="text-sm font-medium text-foreground">
          Method
        </label>
        <select
          id={`${idPrefix}-method`}
          name="method"
          defaultValue="cash"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          {PAYMENT_METHODS.map((option) => (
            <option key={option} value={option}>
              {PAYMENT_METHOD_LABELS[option]}
            </option>
          ))}
        </select>
      </div>
      <SubmitButton label="Record payment" />
      <div className="sm:col-span-3">
        <FormMessage result={result} />
      </div>
    </form>
  )
}
