'use client'

import { adjustStock } from '@/app/actions/products'
import { Field, SubmitButton } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { useActionState } from 'react'

type StockAdjustFormProps = {
  productId: number
  productName: string
}

export function StockAdjustForm({ productId, productName }: StockAdjustFormProps) {
  const [result, formAction] = useActionState(adjustStock, null)
  const idPrefix = `stock-${productId}`

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="productId" value={productId} />

      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-type`} className="text-sm font-medium text-foreground">
          Adjustment for {productName}
        </label>
        <select
          id={`${idPrefix}-type`}
          name="type"
          defaultValue="increase"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          <option value="increase">Increase stock</option>
          <option value="decrease">Decrease stock</option>
        </select>
      </div>

      <Field
        id={`${idPrefix}-quantity`}
        name="quantity"
        type="number"
        inputMode="decimal"
        step="0.01"
        label="Quantity"
        required
      />

      <div className="sm:col-span-2">
        <Field id={`${idPrefix}-notes`} name="notes" label="Reason (optional)" />
      </div>

      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <SubmitButton label="Adjust stock" />
        <FormMessage result={result} />
      </div>
    </form>
  )
}
