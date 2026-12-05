'use client'

import type { FilterOptions } from '@/lib/dashboard/data'
import {
  COMPARISONS,
  PERIODS,
  STATUS_OPTIONS,
  type DashboardFilters,
} from '@/lib/dashboard/period'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type ReactNode } from 'react'

const METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  card: 'Card',
  bank_transfer: 'Bank transfer',
  mobile_money: 'Mobile money',
}

const fieldClasses =
  'bg-surface w-full rounded-lg border border-border px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm">
      <span className="font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

export function FilterBar({
  initial,
  options,
  rangeLabel,
  comparisonLabel,
  scopeFlags,
}: {
  initial: DashboardFilters
  options: FilterOptions
  rangeLabel: string
  comparisonLabel: string | null
  scopeFlags: { sales: boolean; purchases: boolean; products: boolean; staffFilter: boolean; methods: boolean }
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [values, setValues] = useState({
    period: initial.period,
    from: initial.from,
    to: initial.to,
    compare: initial.compare,
    status: initial.status,
    customer: initial.customer ? String(initial.customer) : '',
    supplier: initial.supplier ? String(initial.supplier) : '',
    product: initial.product ? String(initial.product) : '',
    category: initial.category ? String(initial.category) : '',
    brand: initial.brand,
    method: initial.method,
    salesperson: initial.salesperson,
  })

  const set = (key: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }))

  function apply() {
    const params = new URLSearchParams()
    params.set('period', values.period)
    if (values.period === 'custom') {
      if (values.from) params.set('from', values.from)
      if (values.to) params.set('to', values.to)
    }
    params.set('compare', values.compare)
    if (values.status !== 'completed') params.set('status', values.status)
    for (const key of ['customer', 'supplier', 'product', 'category', 'brand', 'method', 'salesperson'] as const) {
      if (values[key]) params.set(key, values[key])
    }
    startTransition(() => router.push(`/?${params.toString()}`))
  }

  function reset() {
    startTransition(() => router.push('/'))
    setValues({
      period: 'this_month',
      from: '',
      to: '',
      compare: 'previous',
      status: 'completed',
      customer: '',
      supplier: '',
      product: '',
      category: '',
      brand: '',
      method: '',
      salesperson: '',
    })
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        apply()
      }}
      className="bg-surface flex flex-col gap-4 rounded-xl border border-border p-5"
      aria-label="Dashboard filters"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Period">
          <select className={fieldClasses} value={values.period} onChange={set('period')}>
            {PERIODS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        {values.period === 'custom' ? (
          <>
            <Field label="From">
              <input type="date" className={fieldClasses} value={values.from} onChange={set('from')} required />
            </Field>
            <Field label="To">
              <input type="date" className={fieldClasses} value={values.to} onChange={set('to')} required />
            </Field>
          </>
        ) : null}
        <Field label="Compare with">
          <select className={fieldClasses} value={values.compare} onChange={set('compare')}>
            {COMPARISONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        {scopeFlags.sales ? (
          <Field label="Invoice status">
            <select className={fieldClasses} value={values.status} onChange={set('status')}>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
      </div>

      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-primary underline-offset-4 hover:underline">
          More filters
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {scopeFlags.sales && options.customers.length ? (
            <Field label="Customer">
              <select className={fieldClasses} value={values.customer} onChange={set('customer')}>
                <option value="">All customers</option>
                {options.customers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          {scopeFlags.purchases && options.suppliers.length ? (
            <Field label="Supplier">
              <select className={fieldClasses} value={values.supplier} onChange={set('supplier')}>
                <option value="">All suppliers</option>
                {options.suppliers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          {scopeFlags.products ? (
            <>
              <Field label="Product">
                <select className={fieldClasses} value={values.product} onChange={set('product')}>
                  <option value="">All products</option>
                  {options.products.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Category">
                <select className={fieldClasses} value={values.category} onChange={set('category')}>
                  <option value="">All categories</option>
                  {options.categories.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Brand">
                <select className={fieldClasses} value={values.brand} onChange={set('brand')}>
                  <option value="">All brands</option>
                  {options.brands.map((brand) => (
                    <option key={brand} value={brand}>
                      {brand}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          ) : null}
          {scopeFlags.methods ? (
            <Field label="Payment method">
              <select className={fieldClasses} value={values.method} onChange={set('method')}>
                <option value="">All methods</option>
                {options.methods.map((method) => (
                  <option key={method} value={method}>
                    {METHOD_LABELS[method] ?? method}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          {scopeFlags.staffFilter && options.salespeople.length ? (
            <Field label="Staff member">
              <select className={fieldClasses} value={values.salesperson} onChange={set('salesperson')}>
                <option value="">All staff</option>
                {options.salespeople.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Product, category and brand filters narrow item-based figures (sales revenue, units, profit, top products).
          Invoice-level figures such as collections, dues and discounts are not affected by them.
        </p>
      </details>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing <span className="font-medium text-foreground">{rangeLabel}</span>
          {comparisonLabel ? (
            <>
              {' '}compared with <span className="font-medium text-foreground">{comparisonLabel}</span>
            </>
          ) : null}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={reset}
            disabled={pending}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60"
          >
            Reset
          </button>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {pending ? 'Updating\u2026' : 'Apply'}
          </button>
        </div>
      </div>
    </form>
  )
}
