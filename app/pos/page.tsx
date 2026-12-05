import { PosLoader } from '@/components/pos-loader'
import { Suspense } from 'react'

export default function PosPage() {
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Point of sale</h1>
        <p className="text-sm text-muted-foreground">Add items, choose a customer, then record the sale.</p>
      </header>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading point of sale...</p>}>
        <PosLoader />
      </Suspense>
    </main>
  )
}
