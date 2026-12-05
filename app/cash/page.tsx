import { CashLoader } from '@/components/cash-loader'
import { PageFallback } from '@/components/page-fallback'
import { Suspense } from 'react'

export default function CashPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <CashLoader />
    </Suspense>
  )
}
