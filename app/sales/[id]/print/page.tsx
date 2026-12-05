import { InvoicePrintLoader } from '@/components/invoice-print-loader'
import { PageFallback } from '@/components/page-fallback'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

async function InvoicePrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const saleId = Number(id)
  if (!Number.isInteger(saleId) || saleId <= 0) notFound()

  return <InvoicePrintLoader saleId={saleId} />
}

export default function InvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageFallback />}>
      <InvoicePrint params={params} />
    </Suspense>
  )
}
