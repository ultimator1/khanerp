import { ContactForm, type ContactRecord } from '@/components/contact-form'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { suppliers } from '@/lib/db/schema'
import { formatMoney } from '@/lib/format'
import { asc } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'

export async function SuppliersLoader() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const access = await getAccess()
  if (!access || !can(access, 'suppliers.view')) return <NoAccess />

  const rows = await db.select().from(suppliers).orderBy(asc(suppliers.name))

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Suppliers</h1>
        <p className="text-sm text-muted-foreground">{rows.length} suppliers</p>
      </header>

      <section aria-labelledby="add-supplier" className="rounded-lg border border-border bg-surface p-6">
        <h2 id="add-supplier" className="mb-4 text-lg font-medium text-foreground">
          Add supplier
        </h2>
        <ContactForm kind="supplier" />
      </section>

      <section aria-labelledby="supplier-list" className="flex flex-col gap-3">
        <h2 id="supplier-list" className="text-lg font-medium text-foreground">
          All suppliers
        </h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No suppliers yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((row) => {
              const contact: ContactRecord = {
                id: row.id,
                name: row.name,
                extraName: row.companyName,
                contactPerson: row.contactPerson,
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
                      <ContactForm kind="supplier" contact={contact} />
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
