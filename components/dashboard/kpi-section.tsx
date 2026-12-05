import { Delta } from '@/components/dashboard/panel'
import type { DashboardData } from '@/lib/dashboard/data'
import { formatMoney, formatPercent, formatQuantity } from '@/lib/format'
import Link from 'next/link'

type Kpi = {
  label: string
  display: string
  current: number
  previous?: number | null
  href?: string
  hint: string
  lowerIsBetter?: boolean
  note?: string
}

function KpiCard({ kpi, compared }: { kpi: Kpi; compared: boolean }) {
  const body = (
    <>
      <span className="text-sm font-medium text-muted-foreground">{kpi.label}</span>
      <span className="font-mono text-2xl font-semibold tabular-nums">{kpi.display}</span>
      <span className="flex flex-wrap items-center gap-x-2 text-sm">
        {compared && kpi.previous !== undefined ? (
          <>
            <Delta current={kpi.current} previous={kpi.previous} lowerIsBetter={kpi.lowerIsBetter} />
            {kpi.previous !== null ? (
              <span className="text-muted-foreground">vs {formatMoney(kpi.previous)}</span>
            ) : null}
          </>
        ) : null}
        {kpi.note ? <span className="text-muted-foreground">{kpi.note}</span> : null}
      </span>
    </>
  )
  const classes = 'bg-surface flex flex-col gap-2 rounded-xl border border-border p-4'
  return kpi.href ? (
    <Link href={kpi.href} title={kpi.hint} className={classes}>
      {body}
    </Link>
  ) : (
    <div title={kpi.hint} className={classes}>
      {body}
    </div>
  )
}

function Group({ title, kpis, compared }: { title: string; kpis: Kpi[]; compared: boolean }) {
  if (kpis.length === 0) return null
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <KpiCard key={kpi.label} kpi={kpi} compared={compared} />
        ))}
      </div>
    </div>
  )
}

export function KpiSection({ data }: { data: DashboardData }) {
  const { current, previous, scope } = data
  const compared = previous !== null
  const p = previous

  const sales: Kpi[] = scope.sales
    ? [
        {
          label: 'Sales',
          display: formatMoney(current.salesTotal),
          current: current.salesTotal,
          previous: p?.salesTotal ?? null,
          href: '/sales',
          hint: 'Invoice totals (including tax and extra charges) for sales in the selected status and period.',
        },
        {
          label: 'Invoices',
          display: formatQuantity(current.invoiceCount),
          current: current.invoiceCount,
          previous: p?.invoiceCount ?? null,
          href: '/sales',
          hint: 'Number of sales invoices in the period.',
        },
        {
          label: 'Average sale',
          display: formatMoney(current.averageSale),
          current: current.averageSale,
          previous: p?.averageSale ?? null,
          hint: 'Total sales divided by the number of invoices.',
        },
        {
          label: 'Discounts given',
          display: formatMoney(current.discount),
          current: current.discount,
          previous: p?.discount ?? null,
          lowerIsBetter: true,
          hint: 'Invoice-level discounts applied to sales in the period.',
        },
        {
          label: 'Tax collected',
          display: formatMoney(current.tax),
          current: current.tax,
          previous: p?.tax ?? null,
          hint: 'VAT charged on sales in the period.',
        },
        {
          label: 'Units sold',
          display: formatQuantity(current.units),
          current: current.units,
          previous: p?.units ?? null,
          hint: 'Total quantity across all sale lines in the period.',
        },
        {
          label: 'Cancelled sales',
          display: formatMoney(current.cancelledTotal),
          current: current.cancelledTotal,
          previous: p?.cancelledTotal ?? null,
          lowerIsBetter: true,
          href: '/sales',
          note: `${current.cancelledCount} invoice${current.cancelledCount === 1 ? '' : 's'}`,
          hint: 'Value of cancelled invoices. These are excluded from sales, profit and collections.',
        },
      ]
    : []

  const money: Kpi[] = []
  if (scope.sales) {
    money.push({
      label: 'Collected from customers',
      display: formatMoney(current.collections),
      current: current.collections,
      previous: p?.collections ?? null,
      href: '/sales',
      hint: 'Customer payments received in the period, including payments on older invoices.',
    })
    if (current.salesTotal > 0) {
      money.push({
        label: 'Collection rate',
        display: formatPercent(current.collections / current.salesTotal, 1),
        current: current.collections / current.salesTotal,
        href: '/sales',
        note: 'Collected vs sales',
        hint: 'Customer payments received in the period divided by sales in the period. It can pass 100% when older dues are collected.',
      })
    }
  }
  if (data.receivables) {
    money.push({
      label: 'Customer dues (today)',
      display: formatMoney(data.receivables.total),
      current: data.receivables.total,
      href: '/sales',
      note: 'All unpaid invoices',
      hint: 'Unpaid balance on all completed sales, regardless of the selected period.',
    })
    money.push(
      {
        label: 'Unpaid invoices',
        display: String(data.receivables.unpaidCount),
        current: data.receivables.unpaidCount,
        href: '/sales',
        note: 'Nothing paid yet',
        hint: 'Completed sales with no payment recorded, regardless of the selected period.',
      },
      {
        label: 'Partly paid invoices',
        display: String(data.receivables.partialCount),
        current: data.receivables.partialCount,
        href: '/sales',
        note: 'Balance remaining',
        hint: 'Completed sales with a payment recorded but a balance still due, regardless of the selected period.',
      },
    )
  }
  if (scope.purchases) {
    money.push(
      {
        label: 'Purchases',
        display: formatMoney(current.purchasesTotal),
        current: current.purchasesTotal,
        previous: p?.purchasesTotal ?? null,
        href: '/purchases',
        hint: 'Total of supplier purchases in the period.',
      },
      {
        label: 'Paid to suppliers',
        display: formatMoney(current.supplierPayments),
        current: current.supplierPayments,
        previous: p?.supplierPayments ?? null,
        href: '/purchases',
        hint: 'Supplier payments made in the period.',
      },
    )
  }
  if (data.payables) {
    money.push({
      label: 'Supplier dues (today)',
      display: formatMoney(data.payables.total),
      current: data.payables.total,
      href: '/purchases',
      note: 'All unpaid bills',
      hint: 'Unpaid balance on all completed purchases, regardless of the selected period.',
    })
    money.push({
      label: 'Unpaid or partly paid bills',
      display: String(data.payables.unpaidCount + data.payables.partialCount),
      current: data.payables.unpaidCount + data.payables.partialCount,
      href: '/purchases',
      note: `${data.payables.unpaidCount} unpaid, ${data.payables.partialCount} partly paid`,
      hint: 'Completed purchases with a balance still owed to the supplier, regardless of the selected period.',
    })
  }
  if (scope.expenses) {
    money.push({
      label: 'Expenses',
      display: formatMoney(current.expenses),
      current: current.expenses,
      previous: p?.expenses ?? null,
      lowerIsBetter: true,
      href: '/expenses',
      note: `${current.expensesCount} record${current.expensesCount === 1 ? '' : 's'}`,
      hint: 'Operating expenses recorded in the period.',
    })
  }

  const profit: Kpi[] =
    scope.profit && scope.sales
      ? [
          {
            label: 'Gross profit',
            display: formatMoney(current.grossProfit),
            current: current.grossProfit,
            previous: p?.grossProfit ?? null,
            href: '/reports',
            note:
              current.costCoverage === null
                ? undefined
                : `${formatPercent(current.costCoverage)} of sales have a cost`,
            hint: 'Net sales minus cost of goods, counted only for items that have a recorded cost price. Items with no cost are left out instead of being treated as free.',
          },
          {
            label: 'Operating profit',
            display: formatMoney(current.operatingProfit),
            current: current.operatingProfit,
            previous: p?.operatingProfit ?? null,
            href: '/reports',
            hint: 'Gross profit minus expenses recorded in the period.',
          },
        ]
      : []

  const cash: Kpi[] = []
  if (scope.sales || scope.expenses) {
    cash.push(
      {
        label: 'Cash in',
        display: formatMoney(current.cashIn),
        current: current.cashIn,
        previous: p?.cashIn ?? null,
        hint: 'Customer payments received in the period.',
      },
      {
        label: 'Cash out',
        display: formatMoney(current.cashOut),
        current: current.cashOut,
        previous: p?.cashOut ?? null,
        lowerIsBetter: true,
        hint: 'Supplier payments plus expenses in the period.',
      },
      {
        label: 'Net cash flow',
        display: formatMoney(current.netCashFlow),
        current: current.netCashFlow,
        previous: p?.netCashFlow ?? null,
        hint: 'Cash in minus cash out for the period, from recorded payments and expenses.',
      },
    )
  }
  if (data.cash) {
    cash.push({
      label: 'Cash account balance',
      display: formatMoney(data.cash.total),
      current: data.cash.total,
      href: '/cash',
      note: `${data.cash.accounts.length} account${data.cash.accounts.length === 1 ? '' : 's'}`,
      hint: 'Current balance across all cash accounts from the ledger.',
    })
  }

  const stock: Kpi[] = data.inventory
    ? [
        {
          label: 'Stock value at cost',
          display: formatMoney(data.inventory.costValue),
          current: data.inventory.costValue,
          href: '/products',
          hint: 'Units in stock multiplied by purchase price.',
        },
        {
          label: 'Stock value at selling price',
          display: formatMoney(data.inventory.retailValue),
          current: data.inventory.retailValue,
          href: '/products',
          hint: 'Units in stock multiplied by selling price.',
        },
        {
          label: 'Low or out of stock',
          display: formatQuantity(data.inventory.lowStock + data.inventory.outOfStock),
          current: data.inventory.lowStock + data.inventory.outOfStock,
          href: '/products',
          note: `${data.inventory.outOfStock} out of stock`,
          hint: 'Products at or below their minimum stock, or with no stock.',
        },
      ]
    : []

  return (
    <div className="flex flex-col gap-6">
      <Group title="Sales" kpis={sales} compared={compared} />
      <Group title="Money in and out" kpis={money} compared={compared} />
      <Group title="Profit" kpis={profit} compared={compared} />
      <Group title="Cash flow" kpis={cash} compared={compared} />
      <Group title="Inventory" kpis={stock} compared={compared} />
    </div>
  )
}
