import { SalePaymentForm } from '@/components/sale-payment-form'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { customers, sales } from '@/lib/db/schema'
import { formatMoney } from '@/lib/format'
import { desc, eq } from 'drizzle-orm'
import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'

const SALES_PAGE_SIZE = 100

export async function SalesLoader() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const access = await getAccess()
  if (!access || !can(access, 'sales.view')) return <NoAccess />

  const rows = await db
    .select({
      id: sales.id,
      invoiceNo: sales.invoiceNo,
      saleDate: sales.saleDate,
      status: sales.status,
      total: sales.total,
      paid: sales.paid,
      customerName: customers.name,
    })
    .from(sales)
    .leftJoin(customers, eq(sales.customerId, customers.id))
    .orderBy(desc(sales.id))
    .limit(SALES_PAGE_SIZE)

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Sales</h1>
        <p className="text-sm text-muted-foreground">Latest {rows.length} sales. Record later payments on credit sales.</p>
      </header>

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sales yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => {
            const total = Number(row.total ?? 0)
            const paid = Number(row.paid ?? 0)
            const due = Math.max(total - paid, 0)
            return (
              <li key={row.id} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground">{row.invoiceNo ?? `Sale ${row.id}`}</span>
                    <span className="text-sm text-muted-foreground">
                      {row.saleDate ?? ''} · {row.customerName ?? 'Walk-in'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <span className="text-foreground">Total {formatMoney(total)}</span>
                    <span className="text-foreground">Paid {formatMoney(paid)}</span>
                    <span className={due > 0 ? 'font-medium text-danger' : 'text-muted-foreground'}>
                      Due {formatMoney(due)}
                    </span>
                    <span className="text-muted-foreground capitalize">{row.status ?? ''}</span>
                    <Link href={`/sales/${row.id}/print`} className="text-primary underline">
                      Print invoice
                    </Link>
                  </div>
                </div>
                {due > 0 ? <SalePaymentForm saleId={row.id} due={due} /> : null}
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
