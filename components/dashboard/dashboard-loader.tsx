import { CompanyLogo } from '@/components/company-logo'
import { FilterBar } from '@/components/dashboard/filter-bar'
import { KpiSection } from '@/components/dashboard/kpi-section'
import { LayoutMenu } from '@/components/dashboard/layout-menu'
import { EmptyNote } from '@/components/dashboard/panel'
import { ReportShortcuts } from '@/components/dashboard/report-shortcuts'
import {
  ActivitySection,
  AgingSection,
  AlertsSection,
  BreakdownSection,
  MonthlySection,
  OperationsSection,
  RankingsSection,
  RecentSection,
  TrendSection,
} from '@/components/dashboard/sections'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'
import { getBranding } from '@/lib/branding'
import { buildScope, loadDashboard, loadFilterOptions } from '@/lib/dashboard/data'
import {
  businessToday,
  comparisonRange,
  describeRange,
  parseFilters,
  resolveRange,
} from '@/lib/dashboard/period'
import { parseHidden } from '@/lib/dashboard/sections'
import { db } from '@/lib/db'
import { businessSettings, dashboardLayouts } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'

type SearchParams = Record<string, string | string[] | undefined>

export async function DashboardLoader({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [access, params] = await Promise.all([getAccess(), searchParams])
  if (!access) redirect('/sign-in')
  if (!can(access, 'dashboard.view')) return <NoAccess />

  const filters = parseFilters(params)
  const today = businessToday()
  const resolved = resolveRange(filters, today)
  const scope = buildScope(access)

  const [options, settingsRows, layoutRows, branding] = await Promise.all([
    loadFilterOptions(scope),
    db.select({ name: businessSettings.name, currency: businessSettings.currency }).from(businessSettings).limit(1),
    db.select().from(dashboardLayouts).where(eq(dashboardLayouts.userId, access.id)).limit(1),
    getBranding(),
  ])
  const currency = settingsRows[0]?.currency ?? ''
  const businessName = settingsRows[0]?.name ?? ''
  const hidden = parseHidden(layoutRows[0]?.hiddenSections)

  const scopeFlags = {
    sales: scope.sales,
    purchases: scope.purchases,
    products: scope.products,
    staffFilter: scope.sales && !scope.ownOnly,
    methods: scope.sales || scope.expenses,
  }

  if (!resolved.ok) {
    return (
      <div className="flex flex-col gap-6">
        <FilterBar initial={filters} options={options} rangeLabel="no valid range" comparisonLabel={null} scopeFlags={scopeFlags} />
        <EmptyNote>{resolved.error}</EmptyNote>
      </div>
    )
  }

  const comparison = comparisonRange(filters, resolved.range)
  const data = await loadDashboard({ access, filters, range: resolved.range, comparison, today })
  const show = (key: string) => !hidden.has(key)
  const exportQuery = new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) => {
      const single = Array.isArray(value) ? value[0] : value
      return single ? [[key, single] as [string, string]] : []
    }),
  ).toString()

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-4">
        {branding.surfaces.includes('dashboard') ? (
          <CompanyLogo name={branding.name} url={branding.logoUrl} version={branding.logoVersion} size="md" />
        ) : null}
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-balance">{businessName ? `${businessName} dashboard` : 'Dashboard'}</h1>
          <p className="text-sm text-muted-foreground">
            {currency ? `Amounts in ${currency}. ` : ''}
            {scope.ownOnly ? 'Showing your own sales.' : 'Figures update with the filters below.'}
          </p>
        </div>
      </header>

      <FilterBar
        initial={filters}
        options={options}
        rangeLabel={`${resolved.label} (${describeRange(resolved.range)})`}
        comparisonLabel={comparison ? describeRange(comparison) : null}
        scopeFlags={scopeFlags}
      />

      {show('alerts') ? <AlertsSection alerts={data.alerts} /> : null}
      {show('kpis') ? <KpiSection data={data} /> : null}
      {show('trend') ? <TrendSection data={data} /> : null}
      {show('monthly') ? <MonthlySection data={data} /> : null}
      {show('breakdowns') ? <BreakdownSection data={data} /> : null}
      {show('rankings') ? <RankingsSection data={data} /> : null}
      {show('aging') ? <AgingSection data={data} /> : null}
      {show('operations') ? <OperationsSection data={data} /> : null}
      {show('recent') ? <RecentSection data={data} /> : null}
      {show('activity') ? <ActivitySection data={data} /> : null}
      {show('reports') ? <ReportShortcuts exportQuery={exportQuery} /> : null}

      <LayoutMenu hidden={[...hidden]} />
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="bg-muted h-40 animate-pulse rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="bg-muted h-28 animate-pulse rounded-xl" />
        ))}
      </div>
      <div className="bg-muted h-72 animate-pulse rounded-xl" />
    </div>
  )
}
