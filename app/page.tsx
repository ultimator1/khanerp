import { DashboardLoader, DashboardSkeleton } from '@/components/dashboard/dashboard-loader'
import { Suspense } from 'react'

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-10">
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardLoader searchParams={searchParams} />
      </Suspense>
    </main>
  )
}
