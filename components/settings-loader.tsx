import { NoAccess } from '@/components/no-access'
import { SettingsForm } from '@/components/settings-form'
import { can, getAccess } from '@/lib/access'
import { db } from '@/lib/db'
import { businessSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import Link from 'next/link'
import { redirect } from 'next/navigation'

export async function SettingsLoader() {
  const access = await getAccess()
  if (!access) redirect('/sign-in')
  if (!can(access, 'settings.view')) return <NoAccess />

  const [row] = await db.select().from(businessSettings).where(eq(businessSettings.id, 1)).limit(1)

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Business details, currency, invoice prefix and VAT rate.{' '}
          <Link href="/settings/branding" className="underline">
            Company branding and logo
          </Link>
        </p>
      </header>
      <SettingsForm
        canEdit={can(access, 'settings.edit')}
        values={{
          name: row?.name ?? '',
          email: row?.email ?? '',
          phone: row?.phone ?? '',
          address: row?.address ?? '',
          currency: row?.currency ?? 'SAR',
          invoicePrefix: row?.invoicePrefix ?? 'INV',
          vatPercent: Number(row?.vatPercent ?? 0),
        }}
      />
    </main>
  )
}
