import { PageFallback } from '@/components/page-fallback'
import { SuppliersLoader } from '@/components/suppliers-loader'
import { Suspense } from 'react'

export default function SuppliersPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <SuppliersLoader />
    </Suspense>
  )
}
