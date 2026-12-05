'use server'

import type { ActionResult } from '@/app/actions/cash'
import { requirePermission, type Access } from '@/lib/access'
import { logActivity } from '@/lib/activity-log'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { account, session, user } from '@/lib/db/schema'
import { readText } from '@/lib/form-parse'
import {
  ALL_PERMISSIONS,
  isRole,
  PROTECTED_ROLES,
  roleDefaults,
  serializeOverrides,
  type PermissionKey,
} from '@/lib/permissions'
import { eq } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'

const MIN_PASSWORD_LENGTH = 8
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function fail(error: string): ActionResult {
  return { ok: false, error }
}

function canManageRole(actor: Access, role: string | null | undefined) {
  if (actor.role === 'owner') return true
  return !PROTECTED_ROLES.includes(role ?? '')
}

function readOverrides(formData: FormData, role: string) {
  const checked = new Set(formData.getAll('permission').map(String))
  const defaults = roleDefaults(role)
  const grant: PermissionKey[] = []
  const deny: PermissionKey[] = []
  for (const key of ALL_PERMISSIONS) {
    if (checked.has(key) && !defaults.has(key)) grant.push(key)
    if (!checked.has(key) && defaults.has(key)) deny.push(key)
  }
  return serializeOverrides(grant, deny)
}

export async function createUser(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const actor = await requirePermission('users.edit')
  const name = readText(formData, 'name', 120)
  const email = readText(formData, 'email', 200).toLowerCase()
  const password = String(formData.get('password') ?? '')
  const role = String(formData.get('role') ?? '')

  if (!name) return fail('Enter the user name.')
  if (!EMAIL_PATTERN.test(email)) return fail('Enter a valid email address.')
  if (password.length < MIN_PASSWORD_LENGTH) return fail(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  if (!isRole(role)) return fail('Choose a role.')
  if (!canManageRole(actor, role)) return fail('Only the owner can create owner or admin accounts.')

  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1)
  if (existing) return fail('An account with this email already exists.')

  const context = await auth.$context
  const passwordHash = await context.password.hash(password)
  const userId = randomUUID()
  const now = new Date()

  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id: userId,
      name,
      email,
      emailVerified: true,
      role,
      permissions: '[]',
      suspended: false,
      createdAt: now,
      updatedAt: now,
    })
    await tx.insert(account).values({
      id: randomUUID(),
      userId,
      accountId: userId,
      providerId: 'credential',
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    })
  })

  await logActivity({ userId: actor.id, userName: actor.name, action: 'user.create', recordId: email, details: `Role ${role}` })
  revalidatePath('/users')
  return { ok: true, message: `Created account for ${email}.` }
}

export async function updateUser(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const actor = await requirePermission('users.edit')
  const id = readText(formData, 'id', 100)
  const role = String(formData.get('role') ?? '')
  const suspended = formData.get('suspended') === 'on'

  const [target] = await db.select().from(user).where(eq(user.id, id)).limit(1)
  if (!target) return fail('User not found.')
  if (!isRole(role)) return fail('Choose a role.')
  if (!canManageRole(actor, target.role) || !canManageRole(actor, role)) {
    return fail('Only the owner can change owner or admin accounts.')
  }
  if (id === actor.id && (suspended || role !== target.role)) {
    return fail('You cannot suspend yourself or change your own role.')
  }

  await db
    .update(user)
    .set({ role, suspended, permissions: readOverrides(formData, role), updatedAt: new Date() })
    .where(eq(user.id, id))
  if (suspended) await db.delete(session).where(eq(session.userId, id))

  await logActivity({
    userId: actor.id,
    userName: actor.name,
    action: 'user.update',
    recordId: target.email ?? id,
    details: `Role ${role}${suspended ? ', suspended' : ''}`,
  })
  revalidatePath('/users')
  return { ok: true, message: `Saved ${target.email}.` }
}

export async function resetPassword(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const actor = await requirePermission('users.edit')
  const id = readText(formData, 'id', 100)
  const password = String(formData.get('password') ?? '')

  const [target] = await db.select().from(user).where(eq(user.id, id)).limit(1)
  if (!target) return fail('User not found.')
  if (!canManageRole(actor, target.role)) return fail('Only the owner can change owner or admin accounts.')
  if (password.length < MIN_PASSWORD_LENGTH) return fail(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)

  const context = await auth.$context
  const passwordHash = await context.password.hash(password)
  await db
    .update(account)
    .set({ password: passwordHash, updatedAt: new Date() })
    .where(eq(account.userId, id))
  await db.delete(session).where(eq(session.userId, id))

  await logActivity({ userId: actor.id, userName: actor.name, action: 'user.reset_password', recordId: target.email ?? id })
  revalidatePath('/users')
  return { ok: true, message: `Password updated for ${target.email}.` }
}
