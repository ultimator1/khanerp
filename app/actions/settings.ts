'use server'

import type { ActionResult } from '@/app/actions/cash'
import { requirePermission } from '@/lib/access'
import { logActivity } from '@/lib/activity-log'
import { db } from '@/lib/db'
import { businessSettings } from '@/lib/db/schema'
import { readOptionalNumber, readOptionalText, readText } from '@/lib/form-parse'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'

export async function saveSettings(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const actor = await requirePermission('settings.edit')

  const name = readText(formData, 'name', 200)
  const email = readOptionalText(formData, 'email', 200)
  const phone = readOptionalText(formData, 'phone', 50)
  const address = readOptionalText(formData, 'address', 500)
  const currency = readText(formData, 'currency', 10)
  const invoicePrefix = readText(formData, 'invoicePrefix', 20)
  const vat = readOptionalNumber(formData, 'vatPercent')

  if (!name) return { ok: false, error: 'Enter the business name.' }
  if (!vat.valid || (vat.value ?? 0) < 0 || (vat.value ?? 0) > 100) {
    return { ok: false, error: 'VAT must be between 0 and 100.' }
  }

  const values = {
    name,
    email,
    phone,
    address,
    currency: currency || 'SAR',
    invoicePrefix: invoicePrefix || 'INV',
    vatPercent: vat.value ?? 0,
    updatedAt: new Date(),
  }

  const updated = await db
    .update(businessSettings)
    .set(values)
    .where(eq(businessSettings.id, 1))
    .returning({ id: businessSettings.id })
  if (updated.length === 0) await db.insert(businessSettings).values({ id: 1, ...values })

  await logActivity({
    userId: actor.id,
    userName: actor.name,
    action: 'settings.update',
    recordId: 'business',
    details: `VAT ${values.vatPercent}%`,
  })
  revalidatePath('/settings')
  return { ok: true, message: 'Settings saved.' }
}
