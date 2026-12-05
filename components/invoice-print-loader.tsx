import { DocumentLogo } from '@/components/company-logo'
import { NoAccess } from '@/components/no-access'
import { PrintButton } from '@/components/print-button'
import { can, getAccess } from '@/lib/access'
import { getBranding } from '@/lib/branding'
import { db } from '@/lib/db'
import { customers, payments, saleItems, sales } from '@/lib/db/schema'
import { formatMoney, formatQuantity } from '@/lib/format'
import { isPaymentMethod, PAYMENT_METHOD_LABELS } from '@/lib/payment-methods'
import { asc, eq } from 'drizzle-orm'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

export async function InvoicePrintLoader({ saleId }: { saleId: number }) {
  const access = await getAccess()
  if (!access) redirect('/sign-in')
  if (!can(access, 'sales.view')) return <NoAccess />

  const [sale] = await db.select().from(sales).where(eq(sales.id, saleId)).limit(1)
  if (!sale) notFound()

  const [items, receipts, customerRows, branding] = await Promise.all([
    db.select().from(saleItems).where(eq(saleItems.saleId, saleId)).orderBy(asc(saleItems.id)),
    db.select().from(payments).where(eq(payments.saleId, saleId)).orderBy(asc(payments.id)),
    sale.customerId ? db.select().from(customers).where(eq(customers.id, sale.customerId)).limit(1) : [],
    getBranding(),
  ])
  const customer = customerRows[0]

  const companyName = branding.name || 'Company'
  const showLogo = branding.surfaces.includes('documents') && branding.logoUrl !== null
  const total = Number(sale.total ?? 0)
  const paid = Number(sale.paid ?? 0)
  const due = Math.max(total - paid, 0)
  const discount = Number(sale.discount ?? 0)
  const tax = Number(sale.tax ?? 0)
  const extraCharge = Number(sale.extraCharge ?? 0)
  const cancelled = sale.status === 'cancelled'

  const contactLines = [
    branding.address,
    [branding.phone, branding.email].filter(Boolean).join(' · '),
    branding.website,
    [branding.registrationInfo && `Reg. ${branding.registrationInfo}`, branding.taxInfo && `Tax ${branding.taxInfo}`]
      .filter(Boolean)
      .join(' · '),
  ].filter(Boolean)

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6 print:max-w-none print:gap-5 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/sales" className="text-sm text-primary underline">
          Back to sales
        </Link>
        <PrintButton />
      </div>

      <article className="flex flex-col gap-8 rounded-lg border border-border bg-surface p-8 print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-col gap-6 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between print:flex-row print:items-start print:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            {showLogo ? (
              <DocumentLogo name={companyName} url={branding.logoUrl} version={branding.logoVersion} />
            ) : null}
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl text-foreground text-balance">{companyName}</h1>
              {branding.documentHeader ? (
                <p className="text-sm font-medium text-foreground">{branding.documentHeader}</p>
              ) : null}
              {contactLines.map((line) => (
                <p key={line} className="text-sm text-muted-foreground">
                  {line}
                </p>
              ))}
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-1 sm:text-right print:text-right">
            <p className="text-sm tracking-widest text-muted-foreground uppercase">Invoice</p>
            <p className="text-xl font-semibold text-foreground">{sale.invoiceNo ?? `Sale ${sale.id}`}</p>
            <p className="text-sm text-muted-foreground">Date {sale.saleDate ?? ''}</p>
            {cancelled ? <p className="text-sm font-semibold text-danger uppercase">Cancelled</p> : null}
          </div>
        </header>

        <section className="flex flex-col gap-1">
          <h2 className="text-sm tracking-widest text-muted-foreground uppercase">Bill to</h2>
          <p className="font-medium text-foreground">{customer?.name ?? 'Walk-in customer'}</p>
          {customer?.businessName ? <p className="text-sm text-foreground">{customer.businessName}</p> : null}
          {customer?.address ? <p className="text-sm text-muted-foreground">{customer.address}</p> : null}
          {customer?.phone ? <p className="text-sm text-muted-foreground">{customer.phone}</p> : null}
        </section>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="py-2 pr-3 font-medium">Item</th>
              <th className="px-3 py-2 text-right font-medium">Qty</th>
              <th className="px-3 py-2 text-right font-medium">Unit price</th>
              <th className="py-2 pl-3 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-border">
                <td className="py-2 pr-3 text-foreground">{item.itemName ?? 'Item'}</td>
                <td className="px-3 py-2 text-right text-foreground">{formatQuantity(Number(item.quantity ?? 0))}</td>
                <td className="px-3 py-2 text-right text-foreground">{formatMoney(Number(item.unitPrice ?? 0))}</td>
                <td className="py-2 pl-3 text-right text-foreground">{formatMoney(Number(item.lineTotal ?? 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="flex justify-end">
          <dl className="flex w-full max-w-xs flex-col gap-1 text-sm">
            <Row label="Subtotal" value={formatMoney(Number(sale.subtotal ?? 0))} />
            {discount > 0 ? <Row label="Discount" value={`-${formatMoney(discount)}`} /> : null}
            {tax > 0 ? <Row label={`Tax (${Number(sale.taxPercent ?? 0)}%)`} value={formatMoney(tax)} /> : null}
            {extraCharge > 0 ? <Row label="Extra charge" value={formatMoney(extraCharge)} /> : null}
            <Row label="Total" value={formatMoney(total)} strong />
            <Row label="Paid" value={formatMoney(paid)} />
            <Row label="Balance due" value={formatMoney(due)} strong />
          </dl>
        </section>

        {receipts.length > 0 ? (
          <section className="flex flex-col gap-2">
            <h2 className="text-sm tracking-widest text-muted-foreground uppercase">Payments received</h2>
            <ul className="flex flex-col gap-1 text-sm text-foreground">
              {receipts.map((receipt) => (
                <li key={receipt.id} className="flex justify-between gap-4">
                  <span>
                    {receipt.paymentDate ?? ''} ·{' '}
                    {isPaymentMethod(receipt.method) ? PAYMENT_METHOD_LABELS[receipt.method] : (receipt.method ?? '')}
                  </span>
                  <span>{formatMoney(Number(receipt.amount ?? 0))}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {sale.notes ? (
          <section className="flex flex-col gap-1">
            <h2 className="text-sm tracking-widest text-muted-foreground uppercase">Notes</h2>
            <p className="text-sm whitespace-pre-line text-foreground">{sale.notes}</p>
          </section>
        ) : null}

        {branding.invoiceFooter ? (
          <footer className="border-t border-border pt-4 text-center text-sm whitespace-pre-line text-muted-foreground">
            {branding.invoiceFooter}
          </footer>
        ) : null}
      </article>
    </main>
  )
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? 'border-t border-border pt-1 font-semibold' : ''}`}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </div>
  )
}
