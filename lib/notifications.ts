import { pool } from '@/lib/db'
import type { Access } from '@/lib/access'

import {
  DEFAULT_PREFERENCES,
  NOTIFICATION_CATEGORIES,
  SEVERITIES,
  categoryLabel,
  type NotificationCategory,
  type NotificationRow,
  type Preferences,
  type Severity,
} from '@/lib/notification-shared'

export { DEFAULT_PREFERENCES, NOTIFICATION_CATEGORIES, SEVERITIES, categoryLabel }
export type { NotificationCategory, NotificationRow, Preferences, Severity }

export type NotifyInput = {
  category: NotificationCategory
  title: string
  body?: string
  actionType?: string
  recordType?: string
  recordId?: string
  href?: string
  severity?: Severity
  actorId?: string | null
  actorName?: string | null
  // A permission key that lets a user see this notification, or "owner" for the super admin only.
  audience: string
  dedupeKey?: string
}

// Inserts a notification once per dedupe key, so the same event never notifies twice.
export async function notify(input: NotifyInput) {
  try {
    await pool.query(
      `insert into notifications
        (category, title, body, action_type, record_type, record_id, href, severity, actor_id, actor_name, audience, dedupe_key, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now())
       on conflict (dedupe_key) do nothing`,
      [
        input.category,
        input.title,
        input.body ?? null,
        input.actionType ?? null,
        input.recordType ?? null,
        input.recordId ?? null,
        input.href ?? null,
        input.severity ?? 'info',
        input.actorId ?? null,
        input.actorName ?? null,
        input.audience,
        input.dedupeKey ?? null,
      ],
    )
  } catch (error) {
    console.error('notification write failed', error)
  }
}

type ActivitySpec = {
  category: NotificationCategory
  title: (recordId: string, details: string) => string
  actionType: string
  recordType: string
  href: string
  severity: Severity
  audience: string
}

const ACTIVITY_SPECS: Record<string, ActivitySpec> = {
  'sale.create': {
    category: 'sales',
    title: (id) => `Sale ${id} created`,
    actionType: 'Created',
    recordType: 'Sale',
    href: '/sales',
    severity: 'success',
    audience: 'sales.view',
  },
  'payment.sale': {
    category: 'payments',
    title: (id, details) => details || `Payment received (${id})`,
    actionType: 'Payment received',
    recordType: 'Sale',
    href: '/sales',
    severity: 'success',
    audience: 'sales.view',
  },
  'purchase.create': {
    category: 'purchases',
    title: (id) => `Purchase ${id} added`,
    actionType: 'Created',
    recordType: 'Purchase',
    href: '/purchases',
    severity: 'success',
    audience: 'purchases.view',
  },
  'payment.purchase': {
    category: 'payments',
    title: (_id, details) => `Supplier payment: ${details}`,
    actionType: 'Supplier payment',
    recordType: 'Purchase',
    href: '/purchases',
    severity: 'info',
    audience: 'purchases.view',
  },
  'expense.create': {
    category: 'expenses',
    title: (id) => `Expense added: ${id}`,
    actionType: 'Created',
    recordType: 'Expense',
    href: '/expenses',
    severity: 'info',
    audience: 'expenses.view',
  },
  'customer.create': {
    category: 'customers',
    title: (_id, details) => `Customer created: ${details}`,
    actionType: 'Created',
    recordType: 'Customer',
    href: '/customers',
    severity: 'success',
    audience: 'customers.view',
  },
  'customer.quick_create': {
    category: 'customers',
    title: (_id, details) => `Customer created: ${details}`,
    actionType: 'Created',
    recordType: 'Customer',
    href: '/customers',
    severity: 'success',
    audience: 'customers.view',
  },
  'customer.update': {
    category: 'customers',
    title: (_id, details) => `Customer updated: ${details}`,
    actionType: 'Updated',
    recordType: 'Customer',
    href: '/customers',
    severity: 'info',
    audience: 'customers.view',
  },
  'supplier.create': {
    category: 'suppliers',
    title: (_id, details) => `Supplier created: ${details}`,
    actionType: 'Created',
    recordType: 'Supplier',
    href: '/suppliers',
    severity: 'success',
    audience: 'suppliers.view',
  },
  'supplier.update': {
    category: 'suppliers',
    title: (_id, details) => `Supplier updated: ${details}`,
    actionType: 'Updated',
    recordType: 'Supplier',
    href: '/suppliers',
    severity: 'info',
    audience: 'suppliers.view',
  },
  'product.create': {
    category: 'products',
    title: (_id, details) => `Product created: ${details}`,
    actionType: 'Created',
    recordType: 'Product',
    href: '/products',
    severity: 'success',
    audience: 'products.view',
  },
  'product.update': {
    category: 'products',
    title: (_id, details) => `Product updated: ${details}`,
    actionType: 'Updated',
    recordType: 'Product',
    href: '/products',
    severity: 'info',
    audience: 'products.view',
  },
  'stock.adjust': {
    category: 'stock',
    title: (id) => `Stock adjusted for product #${id}`,
    actionType: 'Stock adjustment',
    recordType: 'Product',
    href: '/products',
    severity: 'warning',
    audience: 'products.view',
  },
  'user.create': {
    category: 'users',
    title: (id) => `User account created: ${id}`,
    actionType: 'Created',
    recordType: 'User',
    href: '/users',
    severity: 'info',
    audience: 'users.view',
  },
  'user.update': {
    category: 'users',
    title: (id, details) =>
      details.includes('suspended') ? `User suspended: ${id}` : `User role or permissions changed: ${id}`,
    actionType: 'Updated',
    recordType: 'User',
    href: '/users',
    severity: 'warning',
    audience: 'users.view',
  },
  'user.reset_password': {
    category: 'security',
    title: (id) => `Password reset by an administrator: ${id}`,
    actionType: 'Password reset',
    recordType: 'User',
    href: '/users',
    severity: 'warning',
    audience: 'users.view',
  },
  'settings.update': {
    category: 'settings',
    title: () => 'Company settings changed',
    actionType: 'Updated',
    recordType: 'Settings',
    href: '/settings',
    severity: 'info',
    audience: 'settings.view',
  },
  'branding.update': {
    category: 'settings',
    title: () => 'Company logo or branding changed',
    actionType: 'Updated',
    recordType: 'Branding',
    href: '/settings/branding',
    severity: 'info',
    audience: 'settings.view',
  },
  'branding.logo_remove': {
    category: 'settings',
    title: () => 'Company logo removed',
    actionType: 'Removed',
    recordType: 'Branding',
    href: '/settings/branding',
    severity: 'warning',
    audience: 'settings.view',
  },
}

// Called after a backend operation has succeeded and been logged, never from a button click.
export async function notifyFromActivity(input: {
  userId: string
  userName: string | null
  action: string
  recordId?: string
  details?: string
}) {
  const spec = ACTIVITY_SPECS[input.action]
  if (!spec) return
  const recordId = input.recordId ?? ''
  const details = input.details ?? ''
  await notify({
    category: spec.category,
    title: spec.title(recordId, details),
    body: details || undefined,
    actionType: spec.actionType,
    recordType: spec.recordType,
    recordId: recordId || undefined,
    href: spec.href,
    severity: spec.severity,
    actorId: input.userId,
    actorName: input.userName,
    audience: spec.audience,
    dedupeKey: `${input.action}:${recordId}:${input.userId}:${Math.floor(Date.now() / 1000)}`,
  })
}

type Row = {
  id: number
  category: string
  title: string
  body: string | null
  action_type: string | null
  record_type: string | null
  record_id: string | null
  href: string | null
  severity: string
  actor_name: string | null
  created_at: Date
  read_at: Date | null
  archived_at: Date | null
}

function toRow(row: Row): NotificationRow {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    body: row.body,
    actionType: row.action_type,
    recordType: row.record_type,
    recordId: row.record_id,
    href: row.href,
    severity: row.severity,
    actorName: row.actor_name,
    createdAt: row.created_at.toISOString(),
    read: row.read_at !== null,
    archived: row.archived_at !== null,
  }
}

// A user sees a notification they caused, one whose audience permission they hold, or an
// owner-only one when they are the super admin. Sensitive events are never broadcast wider.
function visibility(access: Access, startIndex: number) {
  const clause = `(n.actor_id = $${startIndex} or n.audience = any($${startIndex + 1}::text[]) or (n.audience = 'owner' and $${startIndex + 2}::boolean))`
  return {
    clause,
    values: [access.id, [...access.permissions], access.role === 'owner'] as unknown[],
  }
}

export type NotificationFilter = {
  category?: string
  status?: 'all' | 'unread' | 'read' | 'archived'
  q?: string
  from?: string
  to?: string
  actor?: string
  severity?: string
  page?: number
  pageSize?: number
}

export async function listNotifications(access: Access, filter: NotificationFilter = {}) {
  const pageSize = filter.pageSize ?? 20
  const page = Math.max(1, filter.page ?? 1)
  const vis = visibility(access, 1)
  const values: unknown[] = [...vis.values]
  const where: string[] = [vis.clause]
  const push = (value: unknown) => {
    values.push(value)
    return `$${values.length}`
  }

  if (filter.category) where.push(`n.category = ${push(filter.category)}`)
  if (filter.severity) where.push(`n.severity = ${push(filter.severity)}`)
  if (filter.actor) where.push(`n.actor_name ilike ${push(`%${filter.actor}%`)}`)
  if (filter.from) where.push(`n.created_at >= ${push(filter.from)}::date`)
  if (filter.to) where.push(`n.created_at < (${push(filter.to)}::date + 1)`)
  if (filter.q) {
    const term = push(`%${filter.q}%`)
    where.push(`(n.title ilike ${term} or n.body ilike ${term} or n.record_id ilike ${term})`)
  }
  const status = filter.status ?? 'all'
  if (status === 'unread') where.push('s.read_at is null and s.archived_at is null')
  else if (status === 'read') where.push('s.read_at is not null and s.archived_at is null')
  else if (status === 'archived') where.push('s.archived_at is not null')
  else where.push('s.archived_at is null')

  const base = `from notifications n
    left join notification_states s on s.notification_id = n.id and s.user_id = $1
    where ${where.join(' and ')}`

  const [{ rows: countRows }, { rows }] = await Promise.all([
    pool.query<{ total: string }>(`select count(*) as total ${base}`, values),
    pool.query<Row>(
      `select n.*, s.read_at, s.archived_at ${base} order by n.created_at desc, n.id desc limit ${pageSize} offset ${(page - 1) * pageSize}`,
      values,
    ),
  ])

  return { rows: rows.map(toRow), total: Number(countRows[0]?.total ?? 0), page, pageSize }
}

export async function unreadCount(access: Access) {
  const vis = visibility(access, 1)
  const { rows } = await pool.query<{ total: string }>(
    `select count(*) as total from notifications n
     left join notification_states s on s.notification_id = n.id and s.user_id = $1
     where ${vis.clause} and s.read_at is null and s.archived_at is null`,
    vis.values,
  )
  return Number(rows[0]?.total ?? 0)
}

export async function notificationsAfter(access: Access, afterId: number) {
  const vis = visibility(access, 2)
  const { rows } = await pool.query<Row>(
    `select n.*, s.read_at, s.archived_at from notifications n
     left join notification_states s on s.notification_id = n.id and s.user_id = $2
     where n.id > $1 and ${vis.clause} and s.archived_at is null
     order by n.id asc limit 20`,
    [afterId, ...vis.values],
  )
  return rows.map(toRow)
}

export async function latestNotificationId(access: Access) {
  const vis = visibility(access, 1)
  const { rows } = await pool.query<{ id: number | null }>(
    `select max(n.id) as id from notifications n where ${vis.clause}`,
    vis.values,
  )
  return rows[0]?.id ?? 0
}

export async function getPreferences(userId: string): Promise<Preferences> {
  const { rows } = await pool.query(
    'select sound_enabled, volume, sound_choice, toast_enabled, muted_categories from notification_preferences where user_id = $1',
    [userId],
  )
  const row = rows[0]
  if (!row) return DEFAULT_PREFERENCES
  let muted: string[] = []
  try {
    const parsed = JSON.parse(row.muted_categories)
    if (Array.isArray(parsed)) muted = parsed.filter((value): value is string => typeof value === 'string')
  } catch {
    muted = []
  }
  return {
    soundEnabled: row.sound_enabled,
    volume: row.volume,
    soundChoice: row.sound_choice,
    toastEnabled: row.toast_enabled,
    mutedCategories: muted,
  }
}
