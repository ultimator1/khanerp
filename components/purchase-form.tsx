'use client'

import { createPurchase } from '@/app/actions/purchases'
import { Field, SubmitButton, TextAreaField } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { formatMoney } from '@/lib/format'
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from '@/lib/payment-methods'
import Link from 'next/link'
import { useActionState, useEffect, useState } from 'react'

const CONTROL_CLASS =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary'
const MAX_LINES = 100

type SupplierOption = { id: number; name: string; companyName: string | null }
type ProductOption = { id: number; name: string; sku: string | null; purchasePrice: number | null }
type LineDraft = { key: string; productId: string; quantity: string; unitCost: string }

type PurchaseFormProps = {
  suppliers: SupplierOption[]
  products: ProductOption[]
  hasCashAccount: boolean
}

function createLine(): LineDraft {
  return { key: crypto.randomUUID(), productId: '', quantity: '1', unitCost: '' }
}

export function PurchaseForm({ suppliers, products, hasCashAccount }: PurchaseFormProps) {
  const [result, formAction] = useActionState(createPurchase, null)
  const [lines, setLines] = useState<LineDraft[]>(() => [createLine()])
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())

  useEffect(() => {
    if (!result?.ok) return
    setLines([createLine()])
    setIdempotencyKey(crypto.randomUUID())
  }, [result])

  const subtotal = lines.reduce(
    (sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitCost) || 0),
    0,
  )
  const itemsJson = JSON.stringify(
    lines
      .filter((line) => line.productId)
      .map((line) => ({
        productId: Number(line.productId),
        quantity: Number(line.quantity),
        unitCost: Number(line.unitCost),
      })),
  )

  function updateLine(key: string, patch: Partial<LineDraft>) {
    setLines((previous) => previous.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  function chooseProduct(key: string, productId: string) {
    const product = products.find((option) => String(option.id) === productId)
    setLines((previous) =>
      previous.map((line) => {
        if (line.key !== key) return line
        const suggestedCost = product?.purchasePrice != null ? String(product.purchasePrice) : ''
        return { ...line, productId, unitCost: line.unitCost || suggestedCost }
      }),
    )
  }

  function removeLine(key: string) {
    setLines((previous) => previous.filter((line) => line.key !== key))
  }

  function addLine() {
    setLines((previous) => [...previous, createLine()])
  }

  return (
    <form
      key={idempotencyKey}
      action={formAction}
      className="flex flex-col gap-6 rounded-lg border border-border bg-surface p-4"
    >
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="items" value={itemsJson} />

      <h2 className="text-xl text-foreground">New purchase</h2>

      <div className="flex flex-col gap-1">
        <label htmlFor="purchase-supplier" className="text-sm font-medium text-foreground">
          Supplier
        </label>
        <select id="purchase-supplier" name="supplierId" required defaultValue="" className={CONTROL_CLASS}>
          <option value="" disabled>
            Choose a supplier
          </option>
          {suppliers.map((supplier) => (
            <option key={supplier.id} value={supplier.id}>
              {supplier.companyName ? `${supplier.name} (${supplier.companyName})` : supplier.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium text-foreground">Items</legend>
        {lines.map((line, index) => (
          <div key={line.key} className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
            <div className="flex flex-col gap-1">
              <label htmlFor={`${line.key}-product`} className="text-sm text-foreground">
                Product
              </label>
              <select
                id={`${line.key}-product`}
                required
                value={line.productId}
                onChange={(event) => chooseProduct(line.key, event.target.value)}
                className={CONTROL_CLASS}
              >
                <option value="">Choose a product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.sku ? `${product.name} (${product.sku})` : product.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`${line.key}-quantity`} className="text-sm text-foreground">
                Quantity
              </label>
              <input
                id={`${line.key}-quantity`}
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                value={line.quantity}
                onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                className={CONTROL_CLASS}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`${line.key}-cost`} className="text-sm text-foreground">
                Unit cost
              </label>
              <input
                id={`${line.key}-cost`}
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required
                value={line.unitCost}
                onChange={(event) => updateLine(line.key, { unitCost: event.target.value })}
                className={CONTROL_CLASS}
              />
            </div>
            <button
              type="button"
              onClick={() => removeLine(line.key)}
              disabled={lines.length === 1}
              aria-label={`Remove item ${index + 1}`}
              className="rounded-md border border-border px-3 py-2 text-sm text-foreground disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addLine}
          disabled={lines.length >= MAX_LINES}
          className="self-start rounded-md border border-border px-3 py-2 text-sm text-foreground disabled:opacity-50"
        >
          Add product
        </button>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="purchase-discount" name="discount" type="number" inputMode="decimal" step="0.01" label="Discount" />
        <Field
          id="purchase-extra-cost"
          name="extraCost"
          type="number"
          inputMode="decimal"
          step="0.01"
          label="Extra cost (transport, duty)"
        />
        <Field
          id="purchase-paid"
          name="paid"
          type="number"
          inputMode="decimal"
          step="0.01"
          label="Amount paid now"
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="purchase-method" className="text-sm font-medium text-foreground">
            Method
          </label>
          <select id="purchase-method" name="method" defaultValue="cash" className={CONTROL_CLASS}>
            {PAYMENT_METHODS.map((option) => (
              <option key={option} value={option}>
                {PAYMENT_METHOD_LABELS[option]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <TextAreaField id="purchase-notes" name="notes" label="Notes" />

      {hasCashAccount ? null : (
        <p className="text-sm text-muted-foreground">
          Add a cash account on the{' '}
          <Link href="/cash" className="underline">
            Cash page
          </Link>{' '}
          before paying in cash.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Items subtotal {formatMoney(subtotal)}. The final total is calculated when you save.
        </p>
        <SubmitButton label="Record purchase" />
      </div>
      <FormMessage result={result} />
    </form>
  )
}
