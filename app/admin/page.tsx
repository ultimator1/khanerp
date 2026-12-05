import { AdminLoader } from '@/components/admin-loader'
import { PageFallback } from '@/components/page-fallback'
import { Suspense } from 'react'

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <AdminLoader searchParams={searchParams} />
    </Suspense>
  )
}
