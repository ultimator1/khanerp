import { PageFallback } from '@/components/page-fallback'
import { SignInLoader } from '@/components/sign-in-loader'
import { Suspense } from 'react'

export default function SignInPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <SignInLoader />
    </Suspense>
  )
}
