'use client'

import {
  archiveNotification,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationUnread,
  restoreNotification,
  type NotificationActionResult,
} from '@/app/actions/notifications'
import { UNREAD_KEY } from '@/components/unread-badge'
import { categoryLabel, type NotificationRow } from '@/lib/notification-shared'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { mutate } from 'swr'

const SEVERITY_DOT: Record<string, string> = {
  success: 'bg-chart-green',
  info: 'bg-primary',
  warning: 'bg-chart-amber',
  critical: 'bg-danger',
}

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
  })
}

const ACTION_BUTTON = 'rounded-md border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted'

export function NotificationsList({ rows, total }: { rows: NotificationRow[]; total: number }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function run(action: () => Promise<NotificationActionResult>) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setError(result.error)
      await mutate(UNREAD_KEY)
      router.refresh()
    })
  }

  const hasUnread = rows.some((row) => !row.read && !row.archived)

  return (
    <section aria-labelledby="notification-list-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="notification-list-heading" className="text-lg text-foreground">
          {total} {total === 1 ? 'notification' : 'notifications'}
        </h2>
        <button
          type="button"
          disabled={pending || !hasUnread}
          onClick={() => run(() => markAllNotificationsRead())}
          className="rounded-md border border-border px-3 py-1.5 text-sm text-foreground disabled:opacity-50"
        >
          Mark all as read
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="rounded-md border border-border bg-surface p-6 text-sm text-muted-foreground">
          No notifications match these filters.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-start sm:justify-between ${
                row.read || row.archived ? 'bg-background' : 'bg-surface'
              }`}
            >
              <div className="flex min-w-0 gap-3">
                <span className="mt-1.5 shrink-0" aria-hidden="true">
                  <span className={`block size-2.5 rounded-full ${SEVERITY_DOT[row.severity] ?? SEVERITY_DOT.info}`} />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <p className={`text-sm text-foreground text-pretty ${row.read ? '' : 'font-semibold'}`}>
                    {row.title}
                    {!row.read && !row.archived ? <span className="sr-only"> (unread)</span> : null}
                  </p>
                  {row.body ? <p className="text-sm text-muted-foreground text-pretty">{row.body}</p> : null}
                  <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    <span>{categoryLabel(row.category)}</span>
                    {row.actionType ? <span>{row.actionType}</span> : null}
                    {row.recordType ? (
                      <span>
                        {row.recordType}
                        {row.recordId ? ` ${row.recordId}` : ''}
                      </span>
                    ) : null}
                    {row.actorName ? <span>By {row.actorName}</span> : null}
                    <span className="capitalize">{row.severity}</span>
                    <time dateTime={row.createdAt}>{formatWhen(row.createdAt)}</time>
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {row.href ? (
                  <Link
                    href={row.href}
                    onClick={() => void markNotificationRead(row.id).then(() => mutate(UNREAD_KEY))}
                    className={ACTION_BUTTON}
                  >
                    View
                  </Link>
                ) : null}
                {row.archived ? (
                  <button type="button" disabled={pending} onClick={() => run(() => restoreNotification(row.id))} className={ACTION_BUTTON}>
                    Restore
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => (row.read ? markNotificationUnread(row.id) : markNotificationRead(row.id)))}
                      className={ACTION_BUTTON}
                    >
                      {row.read ? 'Mark unread' : 'Mark read'}
                    </button>
                    <button type="button" disabled={pending} onClick={() => run(() => archiveNotification(row.id))} className={ACTION_BUTTON}>
                      Archive
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
