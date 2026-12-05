'use server'

import type { ActionResult } from '@/app/actions/cash'
import { requirePermission } from '@/lib/access'
import { logActivity } from '@/lib/activity-log'
import { LOGO_SURFACES, LOGO_UPLOAD_PATH, validateLogoUrl } from '@/lib/branding-shared'
import { deleteLogoBlob, storeLogoFile } from '@/lib/branding-storage'
import { db } from '@/lib/db'
import { businessSettings, logoHistory } from '@/lib/db/schema'
import { readOptionalText } from '@/lib/form-parse'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'

function revalidateBranding() {
  revalidatePath('/', 'layout')
}

async function currentLogo() {
  const [row] = await db
    .select({
      logoUrl: businessSettings.logoUrl,
      logoSource: businessSettings.logoSource,
      logoBlobPath: businessSettings.logoBlobPath,
    })
    .from(businessSettings)
    .where(eq(businessSettings.id, 1))
    .limit(1)
  return row
}

type LogoPatch = {
  logoUrl: string | null
  logoSource: 'upload' | 'url' | null
  logoBlobPath: string | null
  logoContentType: string | null
}

const NO_LOGO: LogoPatch = { logoUrl: null, logoSource: null, logoBlobPath: null, logoContentType: null }

export async function saveBranding(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const actor = await requirePermission('settings.edit')

  const website = readOptionalText(formData, 'website', 200)
  if (website && !/^https?:\/\//i.test(website)) {
    return { ok: false, error: 'Enter the website with http:// or https://.' }
  }

  const surfaces = LOGO_SURFACES.map((surface) => surface.key).filter((key) => formData.get(`surface_${key}`) === 'on')
  const logoPublic = formData.get('logoPublic') === 'on'
  const rawUrl = String(formData.get('logoUrl') ?? '').trim()
  const file = formData.get('logoFile')
  const uploaded = file instanceof File && file.size > 0 ? file : null

  const current = await currentLogo()
  let patch: LogoPatch | null = null
  let historyAction: 'set' | 'replace' | 'remove' = 'set'
  let historySource: 'upload' | 'url' | null = null
  let historyReference: string | null = null
  let staleBlobPath: string | null = null

  if (uploaded) {
    const stored = await storeLogoFile(uploaded)
    if (!stored.ok) return { ok: false, error: stored.error }
    patch = {
      logoUrl: LOGO_UPLOAD_PATH,
      logoSource: 'upload',
      logoBlobPath: stored.pathname,
      logoContentType: stored.contentType,
    }
    historyAction = current?.logoUrl ? 'replace' : 'set'
    historySource = 'upload'
    historyReference = stored.pathname
    staleBlobPath = current?.logoBlobPath ?? null
  } else if (rawUrl) {
    const checked = validateLogoUrl(rawUrl)
    if (!checked.ok) return { ok: false, error: checked.error }
    const unchanged = current?.logoSource === 'url' && current.logoUrl === checked.url
    if (!unchanged) {
      patch = { logoUrl: checked.url, logoSource: 'url', logoBlobPath: null, logoContentType: null }
      historyAction = current?.logoUrl ? 'replace' : 'set'
      historySource = 'url'
      historyReference = checked.url
      staleBlobPath = current?.logoBlobPath ?? null
    }
  } else if (current?.logoSource === 'url') {
    patch = NO_LOGO
    historyAction = 'remove'
    historySource = 'url'
    historyReference = current.logoUrl
  }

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
      logoPublic,
      updatedAt: new Date(),
      ...(patch
        ? {
            ...patch,
            logoVersion: sql`coalesce(${businessSettings.logoVersion}, 0) + 1`,
            logoUpdatedAt: new Date(),
          }
        : {}),
    })
    .where(eq(businessSettings.id, 1))

  if (patch) {
    await db.insert(logoHistory).values({
      action: historyAction,
      source: historySource,
      reference: historyReference,
      userId: actor.id,
      userName: actor.name,
    })
    await deleteLogoBlob(staleBlobPath)
  }

  await logActivity({
    userId: actor.id,
    userName: actor.name,
    action: 'branding.update',
    recordId: 'business',
    details: patch ? 'Logo and branding updated' : 'Branding updated',
  })
  revalidateBranding()
  return { ok: true, message: patch ? 'Logo and branding saved.' : 'Branding saved.' }
}

export async function removeLogo(_previous: ActionResult | null): Promise<ActionResult> {
  const actor = await requirePermission('settings.edit')

  const current = await currentLogo()
  if (!current?.logoUrl) return { ok: false, error: 'There is no logo to remove.' }

  await db
    .update(businessSettings)
    .set({
      ...NO_LOGO,
      logoVersion: sql`coalesce(${businessSettings.logoVersion}, 0) + 1`,
      logoUpdatedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(businessSettings.id, 1))
  await db.insert(logoHistory).values({
    action: 'remove',
    source: current.logoSource,
    reference: current.logoSource === 'upload' ? current.logoBlobPath : current.logoUrl,
    userId: actor.id,
    userName: actor.name,
  })
  await deleteLogoBlob(current.logoBlobPath)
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
