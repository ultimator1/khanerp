import { NavLinks } from '@/components/nav-links'
import { can, getAccess } from '@/lib/access'
import { getBranding } from '@/lib/branding'
import { isRole, ROLE_LABELS, type PermissionKey } from '@/lib/permissions'

const NAV_ITEMS: { href: string; label: string; permission: PermissionKey }[] = [
  { href: '/', label: 'Dashboard', permission: 'dashboard.view' },
  { href: '/pos', label: 'POS', permission: 'pos.view' },
  { href: '/sales', label: 'Sales', permission: 'sales.view' },
  { href: '/purchases', label: 'Purchases', permission: 'purchases.view' },
  { href: '/products', label: 'Products', permission: 'products.view' },
  { href: '/customers', label: 'Customers', permission: 'customers.view' },
  { href: '/suppliers', label: 'Suppliers', permission: 'suppliers.view' },
  { href: '/cash', label: 'Cash', permission: 'cash.view' },
  { href: '/expenses', label: 'Expenses', permission: 'expenses.view' },
  { href: '/reports', label: 'Reports', permission: 'reports.view' },
  { href: '/activity', label: 'Activity', permission: 'activity.view' },
  { href: '/settings', label: 'Settings', permission: 'settings.view' },
  { href: '/users', label: 'Users', permission: 'users.view' },
]

export async function AppNav() {
  const access = await getAccess()
  if (!access) return null

  const links = NAV_ITEMS.filter((item) => can(access, item.permission)).map(({ href, label }) => ({
    href,
    label,
  }))
  const branding = await getBranding()

  return (
    <NavLinks
      links={links}
      logo={
        branding.surfaces.includes('nav')
          ? { name: branding.name, url: branding.logoUrl, version: branding.logoVersion }
          : null
      }
      userName={access.name}
      roleLabel={isRole(access.role) ? ROLE_LABELS[access.role] : access.role}
    />
  )
}
