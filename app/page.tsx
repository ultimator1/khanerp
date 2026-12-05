import { DashboardStats, DashboardStatsSkeleton } from '@/components/dashboard-stats'
import { Suspense } from 'react'

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10">
      <header>
        <h1 className="text-2xl font-semibold text-balance">Dashboard</h1>
      </header>
      <Suspense fallback={<DashboardStatsSkeleton />}>
        <DashboardStats />
      </Suspense>
    </main>
  )
}
