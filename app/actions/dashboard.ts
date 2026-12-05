'use server'

import { getAccess } from '@/lib/access'
import { DASHBOARD_SECTIONS } from '@/lib/dashboard/sections'
import { db } from '@/lib/db'
import { dashboardLayouts } from '@/lib/db/schema'
import { revalidatePath } from 'next/cache'

export async function saveDashboardLayout(hidden: string[]): Promise<{ ok: boolean; error?: string }> {
  const access = await getAccess()
  if (!access) return { ok: false, error: 'Sign in again to save your layout.' }

  const allowed = new Set<string>(DASHBOARD_SECTIONS.map((section) => section.key))
  const cleaned = [...new Set(hidden)].filter((key) => allowed.has(key))
  const serialized = JSON.stringify(cleaned)

  await db
    .insert(dashboardLayouts)
    .values({ userId: access.id, hiddenSections: serialized, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: dashboardLayouts.userId,
      set: { hiddenSections: serialized, updatedAt: new Date() },
    })

  revalidatePath('/')
  return { ok: true }
}
