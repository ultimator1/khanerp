import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { customers, products, sales, suppliers } from '@/lib/db/schema'
import { count, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')

  const [productCount, customerCount, supplierCount, salesTotal] = await Promise.all([
    db.select({ value: count() }).from(products),
    db.select({ value: count() }).from(customers),
    db.select({ value: count() }).from(suppliers),
    db.select({ value: sql<number>`coalesce(sum(${sales.total}), 0)::float` }).from(sales),
  ])

  const stats = [
    { label: 'Products', value: productCount[0].value },
    { label: 'Customers', value: customerCount[0].value },
    { label: 'Suppliers', value: supplierCount[0].value },
    { label: 'Total sales', value: Number(salesTotal[0].value).toLocaleString() },
  ]

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-balance">Dashboard</h1>
          <p className="text-sm text-muted-foreground">{session.user.email}</p>
        </div>
      </header>
      <section aria-label="Key figures" className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((stat) => (
          <article
            key={stat.label}
            className="rounded-md border border-border bg-surface p-4"
          >
            <p className="text-sm text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold">{stat.value}</p>
          </article>
        ))}
      </section>
    </main>
  )
}
