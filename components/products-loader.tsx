import { ProductForm, type ProductRecord } from '@/components/product-form'
import { StockAdjustForm } from '@/components/stock-adjust-form'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { categories, products } from '@/lib/db/schema'
import { formatMoney } from '@/lib/format'
import { asc } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'

export async function ProductsLoader() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const access = await getAccess()
  if (!access || !can(access, 'products.view')) return <NoAccess />

  const [rows, categoryRows] = await Promise.all([
    db.select().from(products).orderBy(asc(products.name)),
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.name)),
  ])

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Products and stock</h1>
        <p className="text-sm text-muted-foreground">{rows.length} products</p>
      </header>

      <section aria-labelledby="add-product" className="rounded-lg border border-border bg-surface p-6">
        <h2 id="add-product" className="mb-4 text-lg font-medium text-foreground">
          Add product
        </h2>
        <ProductForm categories={categoryRows} />
      </section>

      <section aria-labelledby="product-list" className="flex flex-col gap-3">
        <h2 id="product-list" className="text-lg font-medium text-foreground">
          All products
        </h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No products yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((row) => {
              const stock = Number(row.stock ?? 0)
              const minStock = Number(row.minStock ?? 0)
              const isLowStock = minStock > 0 && stock <= minStock
              const product: ProductRecord = {
                id: row.id,
                name: row.name,
                sku: row.sku,
                brand: row.brand,
                unit: row.unit,
                description: row.description,
                categoryId: row.categoryId,
                purchasePrice: row.purchasePrice,
                sellingPrice: row.sellingPrice,
                wholesalePrice: row.wholesalePrice,
                minStock: row.minStock,
                archived: row.archived,
              }
              return (
                <li key={row.id} className="rounded-lg border border-border bg-surface p-4">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-foreground">
                      <span className="font-medium">
                        {row.name}
                        {row.archived ? <span className="ml-2 text-sm text-muted-foreground">(archived)</span> : null}
                      </span>
                      <span className="flex flex-wrap items-center gap-3 text-sm">
                        <span className="text-muted-foreground">Selling {formatMoney(row.sellingPrice)}</span>
                        <span className={isLowStock ? 'font-medium text-danger' : 'text-muted-foreground'}>
                          Stock {stock}
                          {isLowStock ? ' (low)' : ''}
                        </span>
                      </span>
                    </summary>
                    <div className="mt-6 flex flex-col gap-8">
                      <ProductForm categories={categoryRows} product={product} />
                      <div className="border-t border-border pt-6">
                        <h3 className="mb-4 text-base font-medium text-foreground">Adjust stock</h3>
                        <StockAdjustForm productId={row.id} productName={row.name} />
                      </div>
                    </div>
                  </details>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}
