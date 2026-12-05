import { CustomersLoader } from '@/components/customers-loader'
import { PageFallback } from '@/components/page-fallback'
import { Suspense } from 'react'

export default function CustomersPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <CustomersLoader />
    </Suspense>
  )
}
