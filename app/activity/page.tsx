import { ActivityLoader } from '@/components/activity-loader'
import { PageFallback } from '@/components/page-fallback'
import { Suspense } from 'react'

export default function ActivityPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ActivityLoader />
    </Suspense>
  )
}
