import { PageFallback } from '@/components/page-fallback'
import { UsersLoader } from '@/components/users-loader'
import { Suspense } from 'react'

export default function UsersPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <UsersLoader />
    </Suspense>
  )
}
