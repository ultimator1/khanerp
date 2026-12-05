import { ContactForm, type ContactRecord } from '@/components/contact-form'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { customers } from '@/lib/db/schema'
import { formatMoney } from '@/lib/format'
import { asc } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'

export async function CustomersLoader() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const access = await getAccess()
  if (!access || !can(access, 'customers.view')) return <NoAccess />

  const rows = await db.select().from(customers).orderBy(asc(customers.name))

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Customers</h1>
        <p className="text-sm text-muted-foreground">{rows.length} customers</p>
      </header>

      <section aria-labelledby="add-customer" className="rounded-lg border border-border bg-surface p-6">
        <h2 id="add-customer" className="mb-4 text-lg font-medium text-foreground">
          Add customer
        </h2>
        <ContactForm kind="customer" />
      </section>

      <section aria-labelledby="customer-list" className="flex flex-col gap-3">
        <h2 id="customer-list" className="text-lg font-medium text-foreground">
          All customers
        </h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No customers yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((row) => {
              const contact: ContactRecord = {
                id: row.id,
                name: row.name,
                extraName: row.businessName,
                contactPerson: null,
                email: row.email,
                phone: row.phone,
                address: row.address,
                notes: row.notes,
                openingBalance: row.openingBalance,
              }
              return (
                <li key={row.id} className="rounded-lg border border-border bg-surface p-4">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-foreground">
                      <span className="font-medium">{row.name}</span>
                      <span className="text-sm text-muted-foreground">
                        Opening balance {formatMoney(row.openingBalance)}
                      </span>
                    </summary>
                    <div className="mt-4">
                      <ContactForm kind="customer" contact={contact} />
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
