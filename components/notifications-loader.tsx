import { NotificationPreferences } from '@/components/notification-preferences'
import { NotificationsList } from '@/components/notifications-list'
import { getAccess } from '@/lib/access'
import {
  getPreferences,
  listNotifications,
  NOTIFICATION_CATEGORIES,
  SEVERITIES,
  type NotificationFilter,
} from '@/lib/notifications'
import Link from 'next/link'
import { redirect } from 'next/navigation'

type Params = Record<string, string | string[] | undefined>

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

const STATUSES = ['all', 'unread', 'read', 'archived'] as const

const FIELD =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary'

export async function NotificationsLoader({ searchParams }: { searchParams: Promise<Params> }) {
  const access = await getAccess()
  if (!access) redirect('/sign-in')

  const params = await searchParams
  const status = STATUSES.find((value) => value === first(params.status)) ?? 'all'
  const filter: NotificationFilter = {
    status,
    category: first(params.category) || undefined,
    severity: first(params.severity) || undefined,
    q: first(params.q)?.trim() || undefined,
    from: first(params.from) || undefined,
    to: first(params.to) || undefined,
    actor: first(params.actor)?.trim() || undefined,
    page: Number(first(params.page)) || 1,
    pageSize: 20,
  }

  const [result, preferences] = await Promise.all([listNotifications(access, filter), getPreferences(access.id)])
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize))

  const pageHref = (page: number) => {
    const next = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      const single = first(value)
      if (single && key !== 'page') next.set(key, single)
    }
    next.set('page', String(page))
    return `/notifications?${next.toString()}`
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Notifications</h1>
        <p className="text-sm text-muted-foreground">
          Important activity you are allowed to see. Archiving hides a notification for you only; the audit record is kept.
        </p>
      </header>

      <form method="get" className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
          Search
          <input name="q" defaultValue={filter.q ?? ''} placeholder="Title, details or record" className={FIELD} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Category
          <select name="category" defaultValue={filter.category ?? ''} className={FIELD}>
            <option value="">All categories</option>
            {NOTIFICATION_CATEGORIES.map((category) => (
              <option key={category.key} value={category.key}>
                {category.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Status
          <select name="status" defaultValue={status} className={FIELD}>
            <option value="all">All active</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Severity
          <select name="severity" defaultValue={filter.severity ?? ''} className={FIELD}>
            <option value="">Any severity</option>
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity} className="capitalize">
                {severity}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Performed by
          <input name="actor" defaultValue={filter.actor ?? ''} placeholder="User name" className={FIELD} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          From
          <input name="from" type="date" defaultValue={filter.from ?? ''} className={FIELD} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          To
          <input name="to" type="date" defaultValue={filter.to ?? ''} className={FIELD} />
        </label>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Apply filters
          </button>
          <Link href="/notifications" className="rounded-md border border-border px-4 py-2 text-sm text-foreground">
            Reset
          </Link>
        </div>
      </form>

      <NotificationsList rows={result.rows} total={result.total} />

      {pages > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
          {result.page > 1 ? (
            <Link href={pageHref(result.page - 1)} className="rounded-md border border-border px-3 py-1.5 text-foreground">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            Page {result.page} of {pages}
          </span>
          {result.page < pages ? (
            <Link href={pageHref(result.page + 1)} className="rounded-md border border-border px-3 py-1.5 text-foreground">
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}

      <NotificationPreferences initial={preferences} />
    </main>
  )
}
