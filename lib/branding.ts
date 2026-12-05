import { parseSurfaces, type Branding } from '@/lib/branding-shared'
import { db } from '@/lib/db'
import { businessSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

export async function getBranding(): Promise<Branding> {
  const [row] = await db.select().from(businessSettings).where(eq(businessSettings.id, 1)).limit(1)
  return {
    name: row?.name ?? '',
    logoUrl: row?.logoUrl || null,
    logoSource: row?.logoSource === 'upload' || row?.logoSource === 'url' ? row.logoSource : null,
    logoPublic: row?.logoPublic === true,
    logoVersion: row?.logoVersion ?? 0,
    surfaces: parseSurfaces(row?.logoSurfaces),
    website: row?.website ?? '',
    registrationInfo: row?.registrationInfo ?? '',
    taxInfo: row?.taxInfo ?? '',
    description: row?.description ?? '',
    invoiceFooter: row?.invoiceFooter ?? '',
    documentHeader: row?.documentHeader ?? '',
    email: row?.email ?? '',
    phone: row?.phone ?? '',
    address: row?.address ?? '',
  }
}
