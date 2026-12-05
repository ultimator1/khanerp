import { PosTerminal, type PosCustomer, type PosProduct } from '@/components/pos-terminal'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { businessSettings, customers, products } from '@/lib/db/schema'
import { asc } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'

export async function PosLoader() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const access = await getAccess()
  if (!access || !can(access, 'pos.view')) return <NoAccess />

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
    <PosTerminal
      products={sellableProducts}
      customers={posCustomers}
      vatPercent={Number(settings?.vatPercent ?? 0)}
    />
  )
}
