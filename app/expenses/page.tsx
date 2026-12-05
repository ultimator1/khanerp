import { ExpensesLoader } from '@/components/expenses-loader'
import { PageFallback } from '@/components/page-fallback'
import { Suspense } from 'react'

export default function ExpensesPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ExpensesLoader />
    </Suspense>
  )
}
