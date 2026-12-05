import { PosTerminal, type PosCustomer, type PosProduct } from '@/components/pos-terminal'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { businessSettings, customers, products } from '@/lib/db/schema'
import { asc } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function PosPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')

  const [productRows, customerRows, [settings]] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        sellingPrice: products.sellingPrice,
        stock: products.stock,
        archived: products.archived,
      })
      .from(products)
      .orderBy(asc(products.name)),
    db.select({ id: customers.id, name: customers.name }).from(customers).orderBy(asc(customers.name)),
    db.select({ vatPercent: businessSettings.vatPercent }).from(businessSettings).limit(1),
  ])

  const sellableProducts: PosProduct[] = productRows
    .filter((row) => !row.archived)
    .map((row) => ({
      id: row.id,
      name: row.name,
      sku: row.sku,
      sellingPrice: row.sellingPrice,
      stock: row.stock,
    }))
  const posCustomers: PosCustomer[] = customerRows.map((row) => ({ id: row.id, name: row.name }))

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Point of sale</h1>
        <p className="text-sm text-muted-foreground">Add items, choose a customer, then record the sale.</p>
      </header>
      <PosTerminal
        products={sellableProducts}
        customers={posCustomers}
        vatPercent={Number(settings?.vatPercent ?? 0)}
      />
    </main>
  )
}
