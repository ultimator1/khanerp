import { PurchaseForm } from '@/components/purchase-form'
import { PurchasePaymentForm } from '@/components/purchase-payment-form'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { cashAccounts, products, purchases, suppliers } from '@/lib/db/schema'
import { formatMoney } from '@/lib/format'
import { asc, desc, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'

const PURCHASES_PAGE_SIZE = 100

export async function PurchasesLoader() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const access = await getAccess()
  if (!access || !can(access, 'purchases.view')) return <NoAccess />

  const [supplierRows, productRows, purchaseRows, cashAccountRows] = await Promise.all([
    db
      .select({ id: suppliers.id, name: suppliers.name, companyName: suppliers.companyName })
      .from(suppliers)
      .orderBy(asc(suppliers.name)),
    db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        purchasePrice: products.purchasePrice,
        archived: products.archived,
      })
      .from(products)
      .orderBy(asc(products.name)),
    db
      .select({
        id: purchases.id,
        purchaseNo: purchases.purchaseNo,
        purchaseDate: purchases.purchaseDate,
        status: purchases.status,
        total: purchases.total,
        paid: purchases.paid,
        supplierName: suppliers.name,
      })
      .from(purchases)
      .leftJoin(suppliers, eq(purchases.supplierId, suppliers.id))
      .orderBy(desc(purchases.id))
      .limit(PURCHASES_PAGE_SIZE),
    db.select({ id: cashAccounts.id }).from(cashAccounts).limit(1),
  ])

  const activeProducts = productRows.filter((product) => !product.archived)
  const hasCashAccount = cashAccountRows.length > 0

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Purchases</h1>
        <p className="text-sm text-muted-foreground">
          Receiving stock from suppliers. Stock rises when a purchase is saved, and cash payments reduce the cash ledger.
        </p>
      </header>

      <PurchaseForm suppliers={supplierRows} products={activeProducts} hasCashAccount={hasCashAccount} />

      <section className="flex flex-col gap-4">
        <h2 className="text-xl text-foreground">Latest {purchaseRows.length} purchases</h2>
        {purchaseRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No purchases yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {purchaseRows.map((row) => {
              const total = Number(row.total ?? 0)
              const paid = Number(row.paid ?? 0)
              const due = Math.max(total - paid, 0)
              return (
                <li key={row.id} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">{row.purchaseNo ?? `Purchase ${row.id}`}</span>
                      <span className="text-sm text-muted-foreground">
                        {row.purchaseDate ?? ''} · {row.supplierName ?? 'Unknown supplier'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm">
                      <span className="text-foreground">Total {formatMoney(total)}</span>
                      <span className="text-foreground">Paid {formatMoney(paid)}</span>
                      <span className={due > 0 ? 'font-medium text-danger' : 'text-muted-foreground'}>
                        Due {formatMoney(due)}
                      </span>
                      <span className="text-muted-foreground capitalize">{row.status ?? ''}</span>
                    </div>
                  </div>
                  {due > 0 ? <PurchasePaymentForm purchaseId={row.id} due={due} /> : null}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}
