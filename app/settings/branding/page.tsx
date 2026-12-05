import { BrandingLoader } from '@/components/branding-loader'
import { PageFallback } from '@/components/page-fallback'
import { Suspense } from 'react'

export default function BrandingPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <BrandingLoader />
    </Suspense>
  )
}
