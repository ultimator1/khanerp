export const DASHBOARD_SECTIONS = [
  { key: 'alerts', label: 'Alerts' },
  { key: 'kpis', label: 'Key figures' },
  { key: 'trend', label: 'Trend chart' },
  { key: 'monthly', label: 'Monthly overview' },
  { key: 'breakdowns', label: 'Breakdown charts' },
  { key: 'rankings', label: 'Top products, customers and staff' },
  { key: 'aging', label: 'Receivables and payables' },
  { key: 'operations', label: 'Stock and cash accounts' },
  { key: 'recent', label: 'Recent transactions' },
  { key: 'activity', label: 'Recent activity' },
  { key: 'reports', label: 'Reports and exports' },
] as const

export type SectionKey = (typeof DASHBOARD_SECTIONS)[number]['key']

export function parseHidden(raw: string | null | undefined): Set<string> {
  if (!raw) return new Set()
  try {
    const parsed: unknown = JSON.parse(raw)
    return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [])
  } catch {
    return new Set()
  }
}
