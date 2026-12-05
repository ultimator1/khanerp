'use server'

import type { ActionResult } from '@/app/actions/cash'
import { requirePermission } from '@/lib/access'
import { logActivity } from '@/lib/activity-log'
import { LOGO_SURFACES, validateLogoUrl } from '@/lib/branding-shared'
import { db } from '@/lib/db'
import { businessSettings, logoHistory } from '@/lib/db/schema'
import { readOptionalText } from '@/lib/form-parse'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'

function revalidateBranding() {
  revalidatePath('/', 'layout')
}

async function ensureSettingsRow() {
  await db.insert(businessSettings).values({ id: 1 }).onConflictDoNothing()
}

export async function saveBranding(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const actor = await requirePermission('settings.edit')

  const rawUrl = String(formData.get('logoUrl') ?? '').trim()
  const surfaces = LOGO_SURFACES.map((surface) => surface.key).filter((key) => formData.get(`surface_${key}`) === 'on')

  let nextUrl: string | null = null
  if (rawUrl) {
    const checked = validateLogoUrl(rawUrl)
    if (!checked.ok) return { ok: false, error: checked.error }
    nextUrl = checked.url
  }

  const website = readOptionalText(formData, 'website', 200)
  if (website && !/^https?:\/\//i.test(website)) {
    return { ok: false, error: 'Enter the website with http:// or https://.' }
  }

  await ensureSettingsRow()
  const [current] = await db
    .select({ logoUrl: businessSettings.logoUrl })
    .from(businessSettings)
    .where(eq(businessSettings.id, 1))
    .limit(1)
  const logoChanged = (current?.logoUrl ?? null) !== nextUrl

  await db
    .update(businessSettings)
    .set({
      website,
      registrationInfo: readOptionalText(formData, 'registrationInfo', 200),
      taxInfo: readOptionalText(formData, 'taxInfo', 200),
      description: readOptionalText(formData, 'description', 1000),
      invoiceFooter: readOptionalText(formData, 'invoiceFooter', 1000),
      documentHeader: readOptionalText(formData, 'documentHeader', 500),
      logoSurfaces: surfaces.join(','),
      updatedAt: new Date(),
      ...(logoChanged
        ? {
            logoUrl: nextUrl,
            logoSource: nextUrl ? 'url' : null,
            logoVersion: sql`coalesce(${businessSettings.logoVersion}, 0) + 1`,
            logoUpdatedAt: new Date(),
          }
        : {}),
    })
    .where(eq(businessSettings.id, 1))

  if (logoChanged) {
    await db.insert(logoHistory).values({
      action: current?.logoUrl ? (nextUrl ? 'replace' : 'remove') : 'set',
      source: nextUrl ? 'url' : null,
      reference: nextUrl,
      userId: actor.id,
      userName: actor.name,
    })
  }

  await logActivity({
    userId: actor.id,
    userName: actor.name,
    action: 'branding.update',
    recordId: 'business',
    details: logoChanged ? 'Logo and branding updated' : 'Branding updated',
  })
  revalidateBranding()
  return { ok: true, message: 'Branding saved.' }
}

export async function removeLogo(_previous: ActionResult | null): Promise<ActionResult> {
  const actor = await requirePermission('settings.edit')

  await ensureSettingsRow()
  const [current] = await db
    .select({ logoUrl: businessSettings.logoUrl })
    .from(businessSettings)
    .where(eq(businessSettings.id, 1))
    .limit(1)
  if (!current?.logoUrl) return { ok: false, error: 'There is no logo to remove.' }

  await db
    .update(businessSettings)
    .set({
      logoUrl: null,
      logoSource: null,
      logoVersion: sql`coalesce(${businessSettings.logoVersion}, 0) + 1`,
      logoUpdatedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(businessSettings.id, 1))
  await db.insert(logoHistory).values({
    action: 'remove',
    source: 'url',
    reference: current.logoUrl,
    userId: actor.id,
    userName: actor.name,
  })
  await logActivity({
    userId: actor.id,
    userName: actor.name,
    action: 'branding.logo_remove',
    recordId: 'business',
    details: 'Logo removed',
  })
  revalidateBranding()
  return { ok: true, message: 'Logo removed.' }
}
