'use client'

import useSWR from 'swr'

const fetcher = async (url: string) => {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('failed')
  return (await response.json()) as { unread: number }
}

export const UNREAD_KEY = '/api/notifications/unread'

export function UnreadBadge() {
  const { data } = useSWR(UNREAD_KEY, fetcher, { refreshInterval: 15000, revalidateOnFocus: true })
  const unread = data?.unread ?? 0
  if (unread <= 0) return null

  return (
    <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-xs font-semibold text-primary-foreground">
      <span aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
      <span className="sr-only">{unread} unread notifications</span>
    </span>
  )
}
