import { InvoicePrintLoader } from '@/components/invoice-print-loader'
import { PageFallback } from '@/components/page-fallback'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

export default async function InvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const saleId = Number(id)
  if (!Number.isInteger(saleId) || saleId <= 0) notFound()

  return (
    <Suspense fallback={<PageFallback />}>
      <InvoicePrintLoader saleId={saleId} />
    </Suspense>
  )
}
