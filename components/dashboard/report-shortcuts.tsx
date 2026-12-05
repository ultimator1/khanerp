import { PrintDashboardButton } from '@/components/dashboard/print-dashboard-button'
import { Panel } from '@/components/dashboard/panel'
import Link from 'next/link'

const SHORTCUTS = [
  {
    title: 'Daily',
    links: [
      { label: 'Today', period: 'today' },
      { label: 'Yesterday', period: 'yesterday' },
    ],
  },
  {
    title: 'Monthly',
    links: [
      { label: 'This month', period: 'this_month' },
      { label: 'Last month', period: 'last_month' },
    ],
  },
  {
    title: 'Yearly',
    links: [
      { label: 'This year', period: 'this_year' },
      { label: 'Last year', period: 'last_year' },
    ],
  },
]

const MODULE_REPORTS = [
  { label: 'Profit and loss', href: '/reports' },
  { label: 'Sales', href: '/sales' },
  { label: 'Purchases', href: '/purchases' },
  { label: 'Expenses', href: '/expenses' },
  { label: 'Cash and bank', href: '/cash' },
  { label: 'Stock', href: '/products' },
  { label: 'Customer statements', href: '/customers' },
  { label: 'Supplier statements', href: '/suppliers' },
]

export function ReportShortcuts({ exportQuery }: { exportQuery: string }) {
  return (
    <Panel title="Reports and exports" description="Jump to a period, print this view or download its figures.">
      <div className="grid gap-4 md:grid-cols-3">
        {SHORTCUTS.map((group) => (
          <div key={group.title} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-muted-foreground">{group.title}</h3>
            <div className="flex flex-wrap gap-2">
              {group.links.map((link) => (
                <Link
                  key={link.period}
                  href={`/?period=${link.period}`}
                  className="bg-muted rounded-md px-3 py-1.5 text-sm font-medium hover:bg-border"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-muted-foreground">Detailed reports</h3>
        <div className="flex flex-wrap gap-2">
          {MODULE_REPORTS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <PrintDashboardButton />
        <a
          href={`/api/dashboard-export?${exportQuery}`}
          className="rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
        >
          Download CSV (opens in Excel)
        </a>
      </div>
    </Panel>
  )
}
