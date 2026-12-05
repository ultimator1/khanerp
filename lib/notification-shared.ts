// Client-safe notification constants and types. Keep database imports out of this file so
// client components can use it without bundling the Postgres driver.

export const NOTIFICATION_CATEGORIES = [
  { key: 'sales', label: 'Sales' },
  { key: 'payments', label: 'Payments' },
  { key: 'purchases', label: 'Purchases' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'stock', label: 'Stock' },
  { key: 'products', label: 'Products' },
  { key: 'customers', label: 'Customers' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'users', label: 'Users and permissions' },
  { key: 'security', label: 'Security' },
  { key: 'assistance', label: 'Assistance requests' },
  { key: 'settings', label: 'Company settings' },
] as const

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]['key']
export type Severity = 'info' | 'success' | 'warning' | 'critical'

export const SEVERITIES: Severity[] = ['info', 'success', 'warning', 'critical']

export function categoryLabel(key: string) {
  return NOTIFICATION_CATEGORIES.find((category) => category.key === key)?.label ?? key
}

export type NotificationRow = {
  id: number
  category: string
  title: string
  body: string | null
  actionType: string | null
  recordType: string | null
  recordId: string | null
  href: string | null
  severity: string
  actorName: string | null
  createdAt: string
  read: boolean
  archived: boolean
}

export type Preferences = {
  soundEnabled: boolean
  volume: number
  soundChoice: string
  toastEnabled: boolean
  mutedCategories: string[]
}

export const DEFAULT_PREFERENCES: Preferences = {
  soundEnabled: true,
  volume: 60,
  soundChoice: 'ting',
  toastEnabled: true,
  mutedCategories: [],
}
