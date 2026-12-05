import { NotificationsLoader } from '@/components/notifications-loader'
import { PageFallback } from '@/components/page-fallback'
import { Suspense } from 'react'

export default function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <NotificationsLoader searchParams={searchParams} />
    </Suspense>
  )
}
