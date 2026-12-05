import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { effectivePermissions, type PermissionKey } from '@/lib/permissions'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'

export type Access = {
  id: string
  name: string
  email: string
  role: string
  permissions: Set<string>
}

export async function getAccess(): Promise<Access | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return null

  const [row] = await db
    .select({
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: user.permissions,
      suspended: user.suspended,
    })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1)

  if (!row || row.suspended) return null

  return {
    id: session.user.id,
    name: row.name ?? row.email ?? 'User',
    email: row.email ?? '',
    role: row.role ?? 'staff',
    permissions: effectivePermissions(row.role, row.permissions),
  }
}

export function can(access: Access, key: PermissionKey) {
  return access.permissions.has(key)
}

export async function requirePermission(key: PermissionKey) {
  const access = await getAccess()
  if (!access) throw new Error('Unauthorized')
  if (!can(access, key)) throw new Error('You do not have permission to do this.')
  return access
}
