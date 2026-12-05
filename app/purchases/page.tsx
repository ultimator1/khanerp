import { PageFallback } from '@/components/page-fallback'
import { PurchasesLoader } from '@/components/purchases-loader'
import { Suspense } from 'react'

export default function PurchasesPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <PurchasesLoader />
    </Suspense>
  )
}
