import { PageFallback } from '@/components/page-fallback'
import { ProductsLoader } from '@/components/products-loader'
import { Suspense } from 'react'

export default function ProductsPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ProductsLoader />
    </Suspense>
  )
}
