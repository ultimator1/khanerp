import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'
import { db } from '@/lib/db'
import { expenses, products, purchases, saleItems, sales } from '@/lib/db/schema'
import { formatMoney } from '@/lib/format'
import { and, desc, eq, gte, sql } from 'drizzle-orm'
import { redirect } from 'next/navigation'

type Period = { label: string; from: string | null }

function buildPeriods(): Period[] {
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const monthStart = `${today.slice(0, 7)}-01`
  const yearStart = `${today.slice(0, 4)}-01-01`
  return [
    { label: 'Today', from: today },
    { label: 'This month', from: monthStart },
    { label: 'This year', from: yearStart },
    { label: 'All time', from: null },
  ]
}

async function totalFor(period: Period) {
  const saleFilter = and(eq(sales.status, 'completed'), period.from ? gte(sales.saleDate, period.from) : undefined)
  const purchaseFilter = and(
    eq(purchases.status, 'received'),
    period.from ? gte(purchases.purchaseDate, period.from) : undefined,
  )
  const expenseFilter = period.from ? gte(expenses.expenseDate, period.from) : undefined

  const [[saleRow], [purchaseRow], [expenseRow], [costRow]] = await Promise.all([
    db
      .select({ total: sql<string>`coalesce(sum(${sales.total}), 0)`, count: sql<string>`count(*)` })
      .from(sales)
      .where(saleFilter),
    db
      .select({ total: sql<string>`coalesce(sum(${purchases.total}), 0)` })
      .from(purchases)
      .where(purchaseFilter),
    db
      .select({ total: sql<string>`coalesce(sum(${expenses.amount}), 0)` })
      .from(expenses)
      .where(expenseFilter),
    db
      .select({
        cost: sql<string>`coalesce(sum(${saleItems.quantity} * coalesce(${saleItems.unitCost}, 0)), 0)`,
      })
      .from(saleItems)
      .innerJoin(sales, eq(sales.id, saleItems.saleId))
      .where(saleFilter),
  ])

  const salesTotal = Number(saleRow.total)
  const expenseTotal = Number(expenseRow.total)
  return {
    salesTotal,
    salesCount: Number(saleRow.count),
    purchaseTotal: Number(purchaseRow.total),
    expenseTotal,
    grossProfit: salesTotal - Number(costRow.cost),
    netProfit: salesTotal - Number(costRow.cost) - expenseTotal,
  }
}

export async function ReportsLoader() {
  const access = await getAccess()
  if (!access) redirect('/sign-in')
  if (!can(access, 'reports.view')) return <NoAccess />

  const periods = buildPeriods()

  const [summaries, receivable, payable, lowStock, topProducts] = await Promise.all([
    Promise.all(periods.map(totalFor)),
    db
      .select({ total: sql<string>`coalesce(sum(${sales.total} - coalesce(${sales.paid}, 0)), 0)` })
      .from(sales)
      .where(and(eq(sales.status, 'completed'), sql`${sales.total} > coalesce(${sales.paid}, 0)`)),
    db
      .select({ total: sql<string>`coalesce(sum(${purchases.total} - coalesce(${purchases.paid}, 0)), 0)` })
      .from(purchases)
      .where(and(eq(purchases.status, 'received'), sql`${purchases.total} > coalesce(${purchases.paid}, 0)`)),
    db
      .select({ id: products.id, name: products.name, stock: products.stock, minStock: products.minStock })
      .from(products)
      .where(and(sql`coalesce(${products.archived}, false) = false`, sql`${products.stock} <= coalesce(${products.minStock}, 0)`))
      .orderBy(products.stock)
      .limit(15),
    db
      .select({
        name: sql<string>`coalesce(${saleItems.itemName}, 'Item')`,
        quantity: sql<string>`sum(${saleItems.quantity})`,
        revenue: sql<string>`sum(${saleItems.lineTotal})`,
      })
      .from(saleItems)
      .innerJoin(sales, eq(sales.id, saleItems.saleId))
      .where(eq(sales.status, 'completed'))
      .groupBy(sql`coalesce(${saleItems.itemName}, 'Item')`)
      .orderBy(desc(sql`sum(${saleItems.lineTotal})`))
      .limit(10),
  ])

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Profit is sales minus the cost recorded on each sold item, then minus expenses.
        </p>
      </header>

      <section aria-labelledby="summary-heading" className="flex flex-col gap-3">
        <h2 id="summary-heading" className="text-xl text-foreground">
          Summary by period
        </h2>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Period</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Sales</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Invoices</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Purchases</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Expenses</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Gross profit</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Net profit</th>
              </tr>
            </thead>
            <tbody>
              {periods.map((period, index) => {
                const row = summaries[index]
                return (
                  <tr key={period.label} className="border-t border-border text-foreground">
                    <th scope="row" className="px-3 py-2 font-medium">{period.label}</th>
                    <td className="px-3 py-2 text-right">{formatMoney(row.salesTotal)}</td>
                    <td className="px-3 py-2 text-right">{row.salesCount}</td>
                    <td className="px-3 py-2 text-right">{formatMoney(row.purchaseTotal)}</td>
                    <td className="px-3 py-2 text-right">{formatMoney(row.expenseTotal)}</td>
                    <td className="px-3 py-2 text-right">{formatMoney(row.grossProfit)}</td>
                    <td className="px-3 py-2 text-right">{formatMoney(row.netProfit)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="balances-heading" className="flex flex-col gap-3">
        <h2 id="balances-heading" className="text-xl text-foreground">
          Outstanding balances
        </h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-border p-4">
            <dt className="text-sm text-muted-foreground">Owed by customers</dt>
            <dd className="text-2xl text-foreground">{formatMoney(Number(receivable[0].total))}</dd>
          </div>
          <div className="rounded-md border border-border p-4">
            <dt className="text-sm text-muted-foreground">Owed to suppliers</dt>
            <dd className="text-2xl text-foreground">{formatMoney(Number(payable[0].total))}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="top-heading" className="flex flex-col gap-3">
        <h2 id="top-heading" className="text-xl text-foreground">
          Top selling items
        </h2>
        {topProducts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No sales yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border text-sm">
            {topProducts.map((item) => (
              <li key={item.name} className="flex items-center justify-between gap-4 px-3 py-2 text-foreground">
                <span>{item.name}</span>
                <span className="text-muted-foreground">
                  {Number(item.quantity)} sold · {formatMoney(Number(item.revenue))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="low-heading" className="flex flex-col gap-3">
        <h2 id="low-heading" className="text-xl text-foreground">
          Low stock
        </h2>
        {lowStock.length === 0 ? (
          <p className="text-sm text-muted-foreground">All products are above their minimum stock.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border text-sm">
            {lowStock.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 px-3 py-2 text-foreground">
                <span>{item.name}</span>
                <span className="text-muted-foreground">
                  {Number(item.stock ?? 0)} in stock · minimum {Number(item.minStock ?? 0)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
