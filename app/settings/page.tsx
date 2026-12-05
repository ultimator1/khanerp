import { PageFallback } from '@/components/page-fallback'
import { SettingsLoader } from '@/components/settings-loader'
import { Suspense } from 'react'

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <SettingsLoader />
    </Suspense>
  )
}
