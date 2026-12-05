import { DonutChart, MonthlyChart, TrendChart } from '@/components/dashboard/charts'
import { EmptyNote, Panel } from '@/components/dashboard/panel'
import type { AgingBucket, Alert, DashboardData, PartyRow } from '@/lib/dashboard/data'
import { formatMoney, formatQuantity } from '@/lib/format'
import Link from 'next/link'

const LEVEL_STYLES: Record<Alert['level'], string> = {
  critical: 'border-danger text-danger',
  warning: 'border-chart-amber text-foreground',
  info: 'border-border text-foreground',
}

const LEVEL_LABELS: Record<Alert['level'], string> = {
  critical: 'Critical',
  warning: 'Attention',
  info: 'Note',
}

export function AlertsSection({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) return null
  return (
    <Panel title="Needs attention" description="Issues found in your current data.">
      <ul className="grid gap-3 md:grid-cols-2">
        {alerts.map((alert) => (
          <li key={alert.id}>
            <Link
              href={alert.href}
              className={`bg-muted flex h-full flex-col gap-1 rounded-lg border-l-4 px-4 py-3 ${LEVEL_STYLES[alert.level]}`}
            >
              <span className="text-xs font-semibold uppercase tracking-wide">{LEVEL_LABELS[alert.level]}</span>
              <span className="text-sm font-medium">{alert.title}</span>
              <span className="text-sm leading-relaxed text-muted-foreground">{alert.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function TrendSection({ data }: { data: DashboardData }) {
  const hasData = data.series.some((point) => point.sales > 0 || point.expenses > 0 || point.purchases > 0 || point.collections > 0)
  const unit = data.seriesGranularity === 'month' ? 'by month' : 'by day'
  return (
    <Panel title={`Sales, collections and expenses ${unit}`} description="Dashed line shows sales in the comparison period.">
      {hasData ? (
        <TrendChart
          points={data.series}
          showSales={data.scope.sales}
          showExpenses={data.scope.expenses}
          showPurchases={data.scope.purchases}
          showPrevious={data.comparison !== null}
        />
      ) : (
        <EmptyNote>No activity was recorded in this period. Try a wider date range.</EmptyNote>
      )}
    </Panel>
  )
}

export function MonthlySection({ data }: { data: DashboardData }) {
  if (!data.scope.sales) return null
  return (
    <Panel
      title={`${data.monthlyYear} monthly overview`}
      description={
        data.scope.profit
          ? 'Sales and expenses per month, with operating profit on items that have a recorded cost.'
          : 'Sales per month.'
      }
    >
      <MonthlyChart points={data.monthly} showProfit={data.scope.profit} showExpenses={data.scope.expenses} />
    </Panel>
  )
}

export function BreakdownSection({ data }: { data: DashboardData }) {
  const { breakdowns, scope } = data
  const cards: { title: string; label: string; slices: { name: string; value: number }[] }[] = []
  if (scope.sales) {
    cards.push(
      { title: 'How customers paid', label: 'Receipts by payment method', slices: breakdowns.paymentMethods },
      { title: 'Paid vs on credit', label: 'Sales paid on invoice versus due', slices: breakdowns.paidVsDue },
      { title: 'Sales by category', label: 'Sales by product category', slices: breakdowns.salesCategories },
    )
  }
  if (scope.expenses) {
    cards.push({ title: 'Expenses by category', label: 'Expenses by category', slices: breakdowns.expenseCategories })
  }
  const visible = cards.filter((card) => card.slices.some((slice) => slice.value > 0))
  if (visible.length === 0) return null
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {visible.map((card) => (
        <Panel key={card.title} title={card.title}>
          <DonutChart slices={card.slices.filter((slice) => slice.value > 0)} label={card.label} />
        </Panel>
      ))}
    </div>
  )
}

function Bars({ items }: { items: { name: string; value: number; sub?: string }[] }) {
  const max = Math.max(...items.map((item) => item.value), 1)
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.name} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{item.name}</span>
            <span className="shrink-0 font-mono tabular-nums">{formatMoney(item.value)}</span>
          </div>
          <div className="bg-muted h-2 overflow-hidden rounded-full">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.max((item.value / max) * 100, 2)}%` }}
            />
          </div>
          {item.sub ? <span className="text-sm text-muted-foreground">{item.sub}</span> : null}
        </li>
      ))}
    </ul>
  )
}

export function RankingsSection({ data }: { data: DashboardData }) {
  const { breakdowns, scope } = data
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {scope.sales ? (
        <Panel title="Top products" description="By net sales revenue." href="/products" hrefLabel="Products">
          {breakdowns.topProducts.length ? (
            <Bars
              items={breakdowns.topProducts.map((product) => ({
                name: product.name,
                value: product.revenue,
                sub: `${formatQuantity(product.units)} sold${product.profit !== null ? ` \u00B7 profit ${formatMoney(product.profit)}` : ''}`,
              }))}
            />
          ) : (
            <EmptyNote>No product sales in this period.</EmptyNote>
          )}
        </Panel>
      ) : null}
      {scope.sales ? (
        <Panel title="Top customers" description="By invoice total." href="/customers" hrefLabel="Customers">
          {breakdowns.topCustomers.length ? (
            <Bars
              items={breakdowns.topCustomers.map((customer) => ({
                name: customer.name,
                value: customer.total,
                sub: `${customer.invoices} invoice${customer.invoices === 1 ? '' : 's'}${customer.due > 0 ? ` \u00B7 due ${formatMoney(customer.due)}` : ''}`,
              }))}
            />
          ) : (
            <EmptyNote>No customer sales in this period.</EmptyNote>
          )}
        </Panel>
      ) : null}
      {scope.sales && !scope.ownOnly ? (
        <Panel title="Sales by staff" description="Who created the invoices.">
          {breakdowns.salespersons.length ? (
            <Bars
              items={breakdowns.salespersons.map((person) => ({
                name: person.name,
                value: person.total,
                sub: `${person.invoices} invoice${person.invoices === 1 ? '' : 's'}`,
              }))}
            />
          ) : (
            <EmptyNote>No staff sales in this period.</EmptyNote>
          )}
        </Panel>
      ) : null}
      {scope.purchases ? (
        <Panel title="Top suppliers" description="By purchase total." href="/suppliers" hrefLabel="Suppliers">
          {breakdowns.topSuppliers.length ? (
            <Bars
              items={breakdowns.topSuppliers.map((supplier) => ({
                name: supplier.name,
                value: supplier.total,
                sub: `${supplier.invoices} purchase${supplier.invoices === 1 ? '' : 's'}${supplier.due > 0 ? ` \u00B7 owed ${formatMoney(supplier.due)}` : ''}`,
              }))}
            />
          ) : (
            <EmptyNote>No purchases in this period.</EmptyNote>
          )}
        </Panel>
      ) : null}
    </div>
  )
}

function AgingPanel({
  title,
  description,
  href,
  data,
  partyLabel,
}: {
  title: string
  description: string
  href: string
  data: { buckets: AgingBucket[]; parties: PartyRow[]; total: number }
  partyLabel: string
}) {
  return (
    <Panel title={title} description={description} href={href}>
      {data.total <= 0 ? (
        <EmptyNote>Nothing outstanding.</EmptyNote>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {data.buckets.map((bucket) => (
              <div key={bucket.label} className="bg-muted flex flex-col gap-1 rounded-lg px-3 py-2">
                <dt className="text-sm text-muted-foreground">{bucket.label}</dt>
                <dd className="font-mono text-sm font-semibold tabular-nums">{formatMoney(bucket.amount)}</dd>
                <dd className="text-sm text-muted-foreground">
                  {bucket.count} invoice{bucket.count === 1 ? '' : 's'}
                </dd>
              </div>
            ))}
          </dl>
          <table className="w-full text-sm">
            <caption className="sr-only">{partyLabel} with the largest outstanding balances</caption>
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th scope="col" className="py-2 font-medium">{partyLabel}</th>
                <th scope="col" className="py-2 text-right font-medium">Open</th>
                <th scope="col" className="py-2 text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {data.parties.map((party) => (
                <tr key={`${party.id}-${party.name}`} className="border-b border-border last:border-0">
                  <td className="py-2">{party.name}</td>
                  <td className="py-2 text-right tabular-nums">{party.invoices}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{formatMoney(party.due)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Panel>
  )
}

export function AgingSection({ data }: { data: DashboardData }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {data.receivables ? (
        <AgingPanel
          title="Customer dues by age"
          description="Unpaid invoices grouped by days since the sale."
          href="/sales"
          data={data.receivables}
          partyLabel="Customer"
        />
      ) : null}
      {data.payables ? (
        <AgingPanel
          title="Supplier dues by age"
          description="Unpaid purchases grouped by days since the purchase."
          href="/purchases"
          data={data.payables}
          partyLabel="Supplier"
        />
      ) : null}
    </div>
  )
}

export function OperationsSection({ data }: { data: DashboardData }) {
  const { inventory, cash } = data
  if (!inventory && !cash) return null
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {inventory ? (
        <Panel title="Stock to reorder" description={`${inventory.products} active products tracked.`} href="/products">
          {inventory.lowList.length ? (
            <table className="w-full text-sm">
              <caption className="sr-only">Products that are low on stock or out of stock</caption>
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th scope="col" className="py-2 font-medium">Product</th>
                  <th scope="col" className="py-2 text-right font-medium">In stock</th>
                  <th scope="col" className="py-2 text-right font-medium">Minimum</th>
                </tr>
              </thead>
              <tbody>
                {inventory.lowList.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0">
                    <td className="py-2">{row.name}</td>
                    <td className={`py-2 text-right tabular-nums ${row.stock <= 0 ? 'font-medium text-danger' : ''}`}>
                      {formatQuantity(row.stock)} {row.unit}
                    </td>
                    <td className="py-2 text-right tabular-nums">{formatQuantity(row.minStock)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyNote>All products are above their minimum stock.</EmptyNote>
          )}
        </Panel>
      ) : null}
      {cash ? (
        <Panel title="Cash accounts" description="Current balance from the ledger." href="/cash">
          {cash.accounts.length ? (
            <ul className="flex flex-col">
              {cash.accounts.map((account) => (
                <li key={account.id} className="flex items-center justify-between border-b border-border py-2 text-sm last:border-0">
                  <span>{account.name}</span>
                  <span className={`font-mono tabular-nums ${account.balance < 0 ? 'text-danger' : ''}`}>
                    {formatMoney(account.balance)}
                  </span>
                </li>
              ))}
              <li className="flex items-center justify-between pt-3 text-sm font-semibold">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatMoney(cash.total)}</span>
              </li>
            </ul>
          ) : (
            <EmptyNote>No cash accounts yet. Add one on the Cash page.</EmptyNote>
          )}
        </Panel>
      ) : null}
    </div>
  )
}

export function RecentSection({ data }: { data: DashboardData }) {
  const { recent, scope } = data
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {scope.sales ? (
        <Panel title="Recent sales" href="/sales" className="lg:col-span-3">
          {recent.sales.length ? (
            <table className="w-full text-sm">
              <caption className="sr-only">Most recent sales invoices</caption>
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th scope="col" className="py-2 font-medium">Invoice</th>
                  <th scope="col" className="py-2 font-medium">Customer</th>
                  <th scope="col" className="hidden py-2 font-medium sm:table-cell">Date</th>
                  <th scope="col" className="py-2 text-right font-medium">Total</th>
                  <th scope="col" className="hidden py-2 text-right font-medium sm:table-cell">Paid</th>
                </tr>
              </thead>
              <tbody>
                {recent.sales.map((sale) => (
                  <tr key={sale.id} className="border-b border-border last:border-0">
                    <td className="py-2 font-medium">{sale.invoiceNo}</td>
                    <td className="py-2">{sale.customer}</td>
                    <td className="hidden py-2 sm:table-cell">{sale.date}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatMoney(sale.total)}</td>
                    <td className="hidden py-2 text-right font-mono tabular-nums sm:table-cell">{formatMoney(sale.paid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyNote>No sales match these filters.</EmptyNote>
          )}
        </Panel>
      ) : null}
      {recent.payments.length || scope.sales || scope.purchases ? (
        <Panel title="Recent payments" className="lg:col-span-2">
          <MoneyList items={recent.payments} empty="No payments in this period." />
        </Panel>
      ) : null}
      {scope.expenses ? (
        <Panel title="Recent expenses" href="/expenses">
          <MoneyList items={recent.expenses} empty="No expenses in this period." />
        </Panel>
      ) : null}
    </div>
  )
}

function MoneyList({
  items,
  empty,
}: {
  items: { id: number; label: string; detail: string; date: string; amount: number }[]
  empty: string
}) {
  if (items.length === 0) return <EmptyNote>{empty}</EmptyNote>
  return (
    <ul className="flex flex-col">
      {items.map((item) => (
        <li key={item.id} className="flex items-start justify-between gap-3 border-b border-border py-2 text-sm last:border-0">
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{item.label}</span>
            <span className="truncate text-muted-foreground">
              {item.date}
              {item.detail ? ` \u00B7 ${item.detail}` : ''}
            </span>
          </span>
          <span className="shrink-0 font-mono tabular-nums">{formatMoney(item.amount)}</span>
        </li>
      ))}
    </ul>
  )
}

export function ActivitySection({ data }: { data: DashboardData }) {
  if (!data.scope.activity) return null
  return (
    <Panel title="Recent activity" href="/activity">
      {data.activity.length ? (
        <ul className="flex flex-col">
          {data.activity.map((entry) => (
            <li key={entry.id} className="flex flex-col gap-1 border-b border-border py-2 text-sm last:border-0 sm:flex-row sm:justify-between">
              <span>
                <span className="font-medium">{entry.userName}</span>{' '}
                <span className="text-muted-foreground">{entry.action}</span>
                {entry.details ? <span className="text-muted-foreground"> {'\u00B7'} {entry.details}</span> : null}
              </span>
              <span className="shrink-0 text-muted-foreground">{entry.at}</span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyNote>No activity recorded yet.</EmptyNote>
      )}
    </Panel>
  )
}
