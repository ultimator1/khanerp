export const MODULES = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'pos', label: 'Point of sale' },
  { key: 'sales', label: 'Sales' },
  { key: 'purchases', label: 'Purchases' },
  { key: 'products', label: 'Products' },
  { key: 'customers', label: 'Customers' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'cash', label: 'Cash' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'reports', label: 'Reports' },
  { key: 'settings', label: 'Settings' },
  { key: 'activity', label: 'Activity log' },
  { key: 'users', label: 'Users' },
] as const

export type ModuleKey = (typeof MODULES)[number]['key']
export type PermissionKey = `${ModuleKey}.view` | `${ModuleKey}.edit`

export const ALL_PERMISSIONS: PermissionKey[] = MODULES.flatMap((module) => [
  `${module.key}.view` as PermissionKey,
  `${module.key}.edit` as PermissionKey,
])

export const ROLES = ['owner', 'admin', 'manager', 'cashier', 'staff'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner (super admin)',
  admin: 'Admin',
  manager: 'Manager',
  cashier: 'Cashier',
  staff: 'Staff',
}

// Only an owner may assign these roles or change the accounts that hold them.
export const PROTECTED_ROLES: readonly string[] = ['owner', 'admin']

const MANAGER_EXCLUDED: PermissionKey[] = ['settings.edit', 'users.view', 'users.edit']

const ROLE_DEFAULTS: Record<Role, PermissionKey[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  manager: ALL_PERMISSIONS.filter((key) => !MANAGER_EXCLUDED.includes(key)),
  cashier: [
    'dashboard.view',
    'pos.view',
    'pos.edit',
    'sales.view',
    'sales.edit',
    'customers.view',
    'customers.edit',
    'products.view',
    'cash.view',
  ],
  staff: ['dashboard.view', 'products.view', 'customers.view', 'sales.view'],
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value)
}

export function isPermissionKey(value: unknown): value is PermissionKey {
  return typeof value === 'string' && (ALL_PERMISSIONS as string[]).includes(value)
}

// Overrides are stored as a JSON array of "+module.action" (grant) and "-module.action" (deny).
export function parseOverrides(raw: string | null | undefined) {
  const grant = new Set<PermissionKey>()
  const deny = new Set<PermissionKey>()
  if (!raw) return { grant, deny }

  let entries: unknown
  try {
    entries = JSON.parse(raw)
  } catch {
    return { grant, deny }
  }
  if (!Array.isArray(entries)) return { grant, deny }

  for (const entry of entries) {
    if (typeof entry !== 'string' || entry.length < 2) continue
    const key = entry.slice(1)
    if (!isPermissionKey(key)) continue
    if (entry[0] === '+') grant.add(key)
    if (entry[0] === '-') deny.add(key)
  }
  return { grant, deny }
}

export function serializeOverrides(grant: Iterable<PermissionKey>, deny: Iterable<PermissionKey>) {
  return JSON.stringify([...[...grant].map((key) => `+${key}`), ...[...deny].map((key) => `-${key}`)])
}

export function roleDefaults(role: string | null | undefined): Set<PermissionKey> {
  return new Set(isRole(role) ? ROLE_DEFAULTS[role] : [])
}

export function effectivePermissions(role: string | null | undefined, overrides: string | null | undefined) {
  const permissions = roleDefaults(role)
  const { grant, deny } = parseOverrides(overrides)
  for (const key of grant) permissions.add(key)
  for (const key of deny) permissions.delete(key)
  return permissions
}
