import { can, getAccess } from '@/lib/access'
import { loadDashboard } from '@/lib/dashboard/data'
import { businessToday, comparisonRange, parseFilters, resolveRange } from '@/lib/dashboard/period'

function csvCell(value: string | number | null) {
  const text = value === null ? '' : String(value)
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export async function GET(request: Request) {
  const access = await getAccess()
  if (!access) return new Response('Sign in to export.', { status: 401 })
  if (!can(access, 'dashboard.view')) return new Response('You do not have access to the dashboard.', { status: 403 })

  const url = new URL(request.url)
  const params: Record<string, string> = {}
  url.searchParams.forEach((value, key) => {
    params[key] = value
  })

  const filters = parseFilters(params)
  const today = businessToday()
  const resolved = resolveRange(filters, today)
  if (!resolved.ok) return new Response(resolved.error, { status: 400 })

  const comparison = comparisonRange(filters, resolved.range)
  const data = await loadDashboard({ access, filters, range: resolved.range, comparison, today })
  const { current, previous, scope } = data

  const lines: (string | number | null)[][] = [
    ['Metric', `${resolved.range.from} to ${resolved.range.to}`, comparison ? `${comparison.from} to ${comparison.to}` : 'No comparison'],
  ]
  const add = (label: string, key: keyof typeof current) => {
    lines.push([label, current[key], previous ? previous[key] : null])
  }

  if (scope.sales) {
    add('Sales', 'salesTotal')
    add('Invoices', 'invoiceCount')
    add('Average sale', 'averageSale')
    add('Discounts given', 'discount')
    add('Tax collected', 'tax')
    add('Units sold', 'units')
    add('Collected from customers', 'collections')
    add('Cancelled sales', 'cancelledTotal')
  }
  if (scope.purchases) {
    add('Purchases', 'purchasesTotal')
    add('Paid to suppliers', 'supplierPayments')
  }
  if (scope.expenses) add('Expenses', 'expenses')
  if (scope.profit && scope.sales) {
    add('Gross profit', 'grossProfit')
    add('Operating profit', 'operatingProfit')
  }
  if (scope.sales || scope.expenses) {
    add('Cash in', 'cashIn')
    add('Cash out', 'cashOut')
    add('Net cash flow', 'netCashFlow')
  }
  if (data.receivables) lines.push(['Customer dues today', data.receivables.total, null])
  if (data.payables) lines.push(['Supplier dues today', data.payables.total, null])

  const body = lines.map((line) => line.map(csvCell).join(',')).join('\n')
  const filename = `dashboard-${resolved.range.from}-to-${resolved.range.to}.csv`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
