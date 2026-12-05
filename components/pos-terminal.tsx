'use client'

import { createQuickCustomer, createSale, type CreateSaleResult, type QuickCustomerResult } from '@/app/actions/sales'
import { SubmitButton } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { formatMoney } from '@/lib/format'
import { roundMoney } from '@/lib/form-parse'
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from '@/lib/payment-methods'
import Link from 'next/link'
import { useActionState, useState } from 'react'

export type PosProduct = {
  id: number
  name: string
  sku: string | null
  sellingPrice: number | null
  stock: number | null
}

export type PosCustomer = { id: number; name: string }

type CartLine = {
  key: string
  productId: number | null
  itemName: string
  quantity: number
  unitPrice: number
  unitCost: number | null
}

type PosTerminalProps = {
  products: PosProduct[]
  customers: PosCustomer[]
  vatPercent: number
}

const INPUT_CLASS =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary'

function parseAmount(raw: string) {
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : 0
}

export function PosTerminal({ products, customers: initialCustomers, vatPercent }: PosTerminalProps) {
  const [cart, setCart] = useState<CartLine[]>([])
  const [customers, setCustomers] = useState(initialCustomers)
  const [search, setSearch] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [discount, setDiscount] = useState('0')
  const [extraCharge, setExtraCharge] = useState('0')
  const [paid, setPaid] = useState('0')
  const [method, setMethod] = useState<string>('cash')
  const [notes, setNotes] = useState('')
  const [outsideName, setOutsideName] = useState('')
  const [outsideQuantity, setOutsideQuantity] = useState('1')
  const [outsidePrice, setOutsidePrice] = useState('')
  const [outsideCost, setOutsideCost] = useState('')
  const [attemptKey, setAttemptKey] = useState(() => crypto.randomUUID())

  const subtotal = roundMoney(cart.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0))
  const discountValue = Math.min(parseAmount(discount), subtotal)
  const taxable = roundMoney(subtotal - discountValue)
  const tax = roundMoney((taxable * vatPercent) / 100)
  const extraValue = parseAmount(extraCharge)
  const total = roundMoney(taxable + tax + extraValue)
  const paidValue = Math.min(parseAmount(paid), total)
  const due = roundMoney(total - paidValue)

  const visibleProducts = products.filter((product) => {
    const term = search.trim().toLowerCase()
    if (!term) return true
    return product.name.toLowerCase().includes(term) || (product.sku ?? '').toLowerCase().includes(term)
  })

  function addProduct(product: PosProduct) {
    setCart((current) => {
      const existing = current.find((line) => line.productId === product.id)
      if (existing) {
        return current.map((line) =>
          line.productId === product.id ? { ...line, quantity: roundMoney(line.quantity + 1) } : line,
        )
      }
      return [
        ...current,
        {
          key: `product-${product.id}`,
          productId: product.id,
          itemName: product.name,
          quantity: 1,
          unitPrice: Number(product.sellingPrice ?? 0),
          unitCost: null,
        },
      ]
    })
  }

  function addOutsideItem() {
    const name = outsideName.trim()
    const quantity = parseAmount(outsideQuantity)
    if (!name || quantity <= 0) return

    setCart((current) => [
      ...current,
      {
        key: `outside-${crypto.randomUUID()}`,
        productId: null,
        itemName: name,
        quantity: roundMoney(quantity),
        unitPrice: roundMoney(parseAmount(outsidePrice)),
        unitCost: outsideCost.trim() === '' ? null : roundMoney(parseAmount(outsideCost)),
      },
    ])
    setOutsideName('')
    setOutsideQuantity('1')
    setOutsidePrice('')
    setOutsideCost('')
  }

  function updateQuantity(key: string, raw: string) {
    const quantity = roundMoney(parseAmount(raw))
    setCart((current) => current.map((line) => (line.key === key ? { ...line, quantity } : line)))
  }

  function removeLine(key: string) {
    setCart((current) => current.filter((line) => line.key !== key))
  }

  async function submitSale(previous: CreateSaleResult | null, _formData: FormData): Promise<CreateSaleResult> {
    const payload = new FormData()
    payload.set(
      'items',
      JSON.stringify(
        cart.map(({ productId, itemName, quantity, unitPrice, unitCost }) => ({
          productId,
          itemName,
          quantity,
          unitPrice,
          unitCost,
        })),
      ),
    )
    payload.set('customerId', customerId)
    payload.set('discount', discount)
    payload.set('extraCharge', extraCharge)
    payload.set('paid', paid)
    payload.set('method', method)
    payload.set('notes', notes)
    payload.set('idempotencyKey', attemptKey)

    const result = await createSale(previous, payload)
    if (result.ok) {
      setCart([])
      setCustomerId('')
      setDiscount('0')
      setExtraCharge('0')
      setPaid('0')
      setNotes('')
      setAttemptKey(crypto.randomUUID())
    }
    return result
  }

  async function registerCustomer(previous: QuickCustomerResult | null, formData: FormData): Promise<QuickCustomerResult> {
    const result = await createQuickCustomer(previous, formData)
    if (result.ok) {
      setCustomers((current) => [...current, result.customer].sort((a, b) => a.name.localeCompare(b.name)))
      setCustomerId(String(result.customer.id))
    }
    return result
  }

  const [saleResult, submitAction, isSubmitting] = useActionState<CreateSaleResult | null, FormData>(submitSale, null)
  const [quickResult, quickAction, isRegistering] = useActionState<QuickCustomerResult | null, FormData>(
    registerCustomer,
    null,
  )

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <section aria-labelledby="pos-products" className="flex flex-1 flex-col gap-4">
        <h2 id="pos-products" className="text-lg font-medium text-foreground">
          Products
        </h2>
        <label htmlFor="pos-search" className="sr-only">
          Search products
        </label>
        <input
          id="pos-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name or SKU"
          className={INPUT_CLASS}
        />
        <ul className="grid gap-3 sm:grid-cols-2">
          {visibleProducts.map((product) => {
            const outOfStock = product.stock !== null && product.stock <= 0
            return (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => addProduct(product)}
                  disabled={outOfStock}
                  className="flex w-full flex-col items-start gap-1 rounded-lg border border-border bg-surface p-4 text-left disabled:opacity-50"
                >
                  <span className="font-medium text-foreground">{product.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {formatMoney(product.sellingPrice)} · Stock {Number(product.stock ?? 0)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            addOutsideItem()
          }}
          className="flex flex-col gap-3 rounded-lg border border-dashed border-border p-4"
        >
          <h3 className="text-base font-medium text-foreground">Item not in inventory</h3>
          <p className="text-sm text-muted-foreground">Sold without reducing stock. Cost is recorded only if entered.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="outside-name" className="text-sm font-medium text-foreground">
                Item name
              </label>
              <input id="outside-name" value={outsideName} onChange={(e) => setOutsideName(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="outside-quantity" className="text-sm font-medium text-foreground">
                Quantity
              </label>
              <input id="outside-quantity" type="number" inputMode="decimal" step="0.01" min="0" value={outsideQuantity} onChange={(e) => setOutsideQuantity(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="outside-price" className="text-sm font-medium text-foreground">
                Unit price
              </label>
              <input id="outside-price" type="number" inputMode="decimal" step="0.01" min="0" value={outsidePrice} onChange={(e) => setOutsidePrice(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="outside-cost" className="text-sm font-medium text-foreground">
                Unit cost (optional)
              </label>
              <input id="outside-cost" type="number" inputMode="decimal" step="0.01" min="0" value={outsideCost} onChange={(e) => setOutsideCost(e.target.value)} className={INPUT_CLASS} />
            </div>
          </div>
          <button type="submit" className="self-start rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground">
            Add to cart
          </button>
        </form>
      </section>

      <section aria-labelledby="pos-cart" className="flex w-full flex-col gap-6 lg:max-w-md">
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
          <h2 id="pos-cart" className="text-lg font-medium text-foreground">
            Cart
          </h2>
          {cart.length === 0 ? (
            <p className="text-sm text-muted-foreground">No items yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {cart.map((line) => (
                <li key={line.key} className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm text-foreground">
                    {line.itemName}
                    {line.productId === null ? <span className="ml-1 text-muted-foreground">(outside)</span> : null}
                  </span>
                  <div className="flex items-center gap-2">
                    <label htmlFor={`qty-${line.key}`} className="sr-only">
                      Quantity for {line.itemName}
                    </label>
                    <input
                      id={`qty-${line.key}`}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={line.quantity}
                      onChange={(e) => updateQuantity(line.key, e.target.value)}
                      className="w-20 rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
                    />
                    <span className="w-24 text-right text-sm text-foreground">{formatMoney(line.quantity * line.unitPrice)}</span>
                    <button type="button" onClick={() => removeLine(line.key)} className="text-sm text-muted-foreground underline">
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form action={submitAction} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
          <h2 className="text-lg font-medium text-foreground">Checkout</h2>

          <div className="flex flex-col gap-1">
            <label htmlFor="sale-customer" className="text-sm font-medium text-foreground">
              Customer
            </label>
            <select id="sale-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={INPUT_CLASS}>
              <option value="">Walk-in customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="sale-discount" className="text-sm font-medium text-foreground">
                Discount
              </label>
              <input id="sale-discount" type="number" inputMode="decimal" step="0.01" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="sale-extra" className="text-sm font-medium text-foreground">
                Extra charge
              </label>
              <input id="sale-extra" type="number" inputMode="decimal" step="0.01" min="0" value={extraCharge} onChange={(e) => setExtraCharge(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="sale-paid" className="text-sm font-medium text-foreground">
                Amount paid now
              </label>
              <input id="sale-paid" type="number" inputMode="decimal" step="0.01" min="0" value={paid} onChange={(e) => setPaid(e.target.value)} className={INPUT_CLASS} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="sale-method" className="text-sm font-medium text-foreground">
                Payment method
              </label>
              <select id="sale-method" value={method} onChange={(e) => setMethod(e.target.value)} className={INPUT_CLASS}>
                {PAYMENT_METHODS.map((option) => (
                  <option key={option} value={option}>
                    {PAYMENT_METHOD_LABELS[option]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="sale-notes" className="text-sm font-medium text-foreground">
              Notes
            </label>
            <input id="sale-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className={INPUT_CLASS} />
          </div>

          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="text-right text-foreground">{formatMoney(subtotal)}</dd>
            <dt className="text-muted-foreground">Tax ({vatPercent}%)</dt>
            <dd className="text-right text-foreground">{formatMoney(tax)}</dd>
            <dt className="font-medium text-foreground">Total</dt>
            <dd className="text-right font-medium text-foreground">{formatMoney(total)}</dd>
            <dt className="text-muted-foreground">Due after payment</dt>
            <dd className={due > 0 ? 'text-right font-medium text-danger' : 'text-right text-foreground'}>{formatMoney(due)}</dd>
          </dl>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={isSubmitting || cart.length === 0}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
            >
              {isSubmitting ? 'Recording...' : 'Record sale'}
            </button>
            <FormMessage result={saleResult} />
            {saleResult?.ok ? (
              <Link
                href={`/sales/${saleResult.saleId}/print`}
                target="_blank"
                rel="noopener"
                className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground"
              >
                Print invoice
              </Link>
            ) : null}
          </div>
        </form>

        <form action={quickAction} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-6">
          <h2 className="text-base font-medium text-foreground">Quick add customer</h2>
          <div className="flex flex-col gap-1">
            <label htmlFor="quick-customer-name" className="text-sm font-medium text-foreground">
              Name
            </label>
            <input id="quick-customer-name" name="name" required className={INPUT_CLASS} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="quick-customer-phone" className="text-sm font-medium text-foreground">
              Phone (optional)
            </label>
            <input id="quick-customer-phone" name="phone" type="tel" inputMode="tel" className={INPUT_CLASS} />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <SubmitButton label={isRegistering ? 'Adding...' : 'Add and select'} />
            <FormMessage result={quickResult} />
          </div>
        </form>
      </section>
    </div>
  )
}
