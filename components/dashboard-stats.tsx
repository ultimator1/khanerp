import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { customers, products, sales, suppliers } from '@/lib/db/schema'
import { count, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'

const statCards = ['Products', 'Customers', 'Suppliers', 'Total sales']

export async function DashboardStats() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const access = await getAccess()
  if (!access || !can(access, 'dashboard.view')) return <NoAccess />

  const [productCount, customerCount, supplierCount, salesTotal] = await Promise.all([
    db.select({ value: count() }).from(products),
    db.select({ value: count() }).from(customers),
    db.select({ value: count() }).from(suppliers),
    db.select({ value: sql<number>`coalesce(sum(${sales.total}), 0)::float` }).from(sales),
  ])

  const stats = [
    { label: statCards[0], value: productCount[0].value },
    { label: statCards[1], value: customerCount[0].value },
    { label: statCards[2], value: supplierCount[0].value },
    { label: statCards[3], value: Number(salesTotal[0].value).toLocaleString() },
  ]

  return (
    <>
      <p className="-mt-6 text-sm text-muted-foreground">{session.user.email}</p>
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
    </>
  )
}

export function DashboardStatsSkeleton() {
  return (
    <section aria-label="Key figures" aria-busy="true" className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {statCards.map((label) => (
        <article key={label} className="rounded-md border border-border bg-surface p-4">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 h-7 w-16 rounded bg-muted" />
        </article>
      ))}
    </section>
  )
}
