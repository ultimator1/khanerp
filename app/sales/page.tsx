import { PageFallback } from '@/components/page-fallback'
import { SalesLoader } from '@/components/sales-loader'
import { Suspense } from 'react'

export default function SalesPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <SalesLoader />
    </Suspense>
  )
}
