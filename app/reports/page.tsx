import { PageFallback } from '@/components/page-fallback'
import { ReportsLoader } from '@/components/reports-loader'
import { Suspense } from 'react'

export default function ReportsPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ReportsLoader />
    </Suspense>
  )
}
