'use server'

import { getAccess } from '@/lib/access'
import { pool } from '@/lib/db'
import { NOTIFICATION_CATEGORIES } from '@/lib/notifications'
import { revalidatePath } from 'next/cache'

export type NotificationActionResult = { ok: true; message: string } | { ok: false; error: string }

// Every statement below only touches the caller's own read/archive state and only for
// notifications they are allowed to see; the notification rows and audit log are never deleted.
async function visibleIds(userId: string, permissions: string[], isOwner: boolean, ids?: number[]) {
  const { rows } = await pool.query<{ id: number }>(
    `select n.id from notifications n
     where (n.actor_id = $1 or n.audience = any($2::text[]) or (n.audience = 'owner' and $3::boolean))
     ${ids ? 'and n.id = any($4::int[])' : ''}`,
    ids ? [userId, permissions, isOwner, ids] : [userId, permissions, isOwner],
  )
  return rows.map((row) => row.id)
}

async function setState(column: 'read_at' | 'archived_at', value: 'now' | 'clear', ids?: number[]) {
  const access = await getAccess()
  if (!access) return { ok: false, error: 'Please sign in again.' } as const

  const allowed = await visibleIds(access.id, [...access.permissions], access.role === 'owner', ids)
  if (allowed.length === 0) return { ok: true, message: 'Nothing to update.' } as const

  await pool.query(
    `insert into notification_states (user_id, notification_id, ${column})
     select $1, unnest($2::int[]), ${value === 'now' ? 'now()' : 'null'}
     on conflict (user_id, notification_id) do update set ${column} = excluded.${column}`,
    [access.id, allowed],
  )
  revalidatePath('/notifications')
  return { ok: true, message: 'Updated.' } as const
}

export async function markNotificationRead(id: number): Promise<NotificationActionResult> {
  if (!Number.isInteger(id)) return { ok: false, error: 'Invalid notification.' }
  return setState('read_at', 'now', [id])
}

export async function markNotificationUnread(id: number): Promise<NotificationActionResult> {
  if (!Number.isInteger(id)) return { ok: false, error: 'Invalid notification.' }
  return setState('read_at', 'clear', [id])
}

export async function markAllNotificationsRead(): Promise<NotificationActionResult> {
  return setState('read_at', 'now')
}

export async function archiveNotification(id: number): Promise<NotificationActionResult> {
  if (!Number.isInteger(id)) return { ok: false, error: 'Invalid notification.' }
  return setState('archived_at', 'now', [id])
}

export async function restoreNotification(id: number): Promise<NotificationActionResult> {
  if (!Number.isInteger(id)) return { ok: false, error: 'Invalid notification.' }
  return setState('archived_at', 'clear', [id])
}

const SOUND_CHOICES = ['ting', 'chime', 'soft']

export async function savePreferences(input: {
  soundEnabled: boolean
  volume: number
  soundChoice: string
  toastEnabled: boolean
  mutedCategories: string[]
}): Promise<NotificationActionResult> {
  const access = await getAccess()
  if (!access) return { ok: false, error: 'Please sign in again.' }

  const volume = Math.min(100, Math.max(0, Math.round(Number(input.volume))))
  const soundChoice = SOUND_CHOICES.includes(input.soundChoice) ? input.soundChoice : 'ting'
  const known = new Set<string>(NOTIFICATION_CATEGORIES.map((category) => category.key))
  const muted = input.mutedCategories.filter((key) => known.has(key))

  await pool.query(
    `insert into notification_preferences (user_id, sound_enabled, volume, sound_choice, toast_enabled, muted_categories, updated_at)
     values ($1,$2,$3,$4,$5,$6, now())
     on conflict (user_id) do update set
       sound_enabled = excluded.sound_enabled,
       volume = excluded.volume,
       sound_choice = excluded.sound_choice,
       toast_enabled = excluded.toast_enabled,
       muted_categories = excluded.muted_categories,
       updated_at = now()`,
    [access.id, Boolean(input.soundEnabled), volume, soundChoice, Boolean(input.toastEnabled), JSON.stringify(muted)],
  )
  revalidatePath('/notifications')
  return { ok: true, message: 'Notification preferences saved.' }
}
