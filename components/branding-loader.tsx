import { BrandingForm } from '@/components/branding-form'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'
import { getBranding } from '@/lib/branding'
import { db } from '@/lib/db'
import { logoHistory } from '@/lib/db/schema'
import { desc } from 'drizzle-orm'
import Link from 'next/link'
import { redirect } from 'next/navigation'

const ACTION_LABELS: Record<string, string> = {
  set: 'Logo set',
  replace: 'Logo replaced',
  remove: 'Logo removed',
}

export async function BrandingLoader() {
  const access = await getAccess()
  if (!access) redirect('/sign-in')
  if (!can(access, 'settings.view')) return <NoAccess />

  const [branding, history] = await Promise.all([
    getBranding(),
    db.select().from(logoHistory).orderBy(desc(logoHistory.createdAt)).limit(10),
  ])

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Company branding</h1>
        <p className="text-sm text-muted-foreground">
          Logo and company details shown across KhanERP.{' '}
          <Link href="/settings" className="underline">
            Back to settings
          </Link>
        </p>
      </header>

      <BrandingForm branding={branding} canEdit={can(access, 'settings.edit')} />

      <section className="flex flex-col gap-3 border-t border-border pt-6" aria-labelledby="history-heading">
        <h2 id="history-heading" className="text-lg font-semibold">
          Logo update history
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">No logo changes yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border text-sm">
            {history.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span>
                  {ACTION_LABELS[entry.action] ?? entry.action}
                  {entry.userName ? ` by ${entry.userName}` : ''}
                </span>
                <span className="text-muted-foreground">
                  {entry.createdAt ? entry.createdAt.toISOString().slice(0, 16).replace('T', ' ') : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
