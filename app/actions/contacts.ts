'use server'

import type { ActionResult } from '@/app/actions/cash'
import { logActivity } from '@/lib/activity-log'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { customers, suppliers } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

const MAX_TEXT_LENGTH = 200
const MAX_NOTES_LENGTH = 1000
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

type ContactFields = {
  name: string
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
  openingBalance: number
}

function fail(error: string): ActionResult {
  return { ok: false, error }
}

async function requireUser() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user
}

function readText(formData: FormData, key: string, maxLength: number) {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function readOptionalText(formData: FormData, key: string, maxLength: number) {
  return readText(formData, key, maxLength) || null
}

function readRecordId(formData: FormData) {
  const id = Number(formData.get('id'))
  return Number.isInteger(id) && id > 0 ? id : null
}

function parseContactFields(formData: FormData): ParseResult<ContactFields> {
  const name = readText(formData, 'name', MAX_TEXT_LENGTH)
  const email = readOptionalText(formData, 'email', MAX_TEXT_LENGTH)
  const openingBalance = Math.round(Number(formData.get('openingBalance') || 0) * 100) / 100

  if (!name) return { ok: false, error: 'Enter a name.' }
  if (email && !EMAIL_PATTERN.test(email)) return { ok: false, error: 'Enter a valid email address.' }
  if (!Number.isFinite(openingBalance) || openingBalance < 0) {
    return { ok: false, error: 'Opening balance must be zero or more.' }
  }

  return {
    ok: true,
    value: {
      name,
      email,
      phone: readOptionalText(formData, 'phone', 50),
      address: readOptionalText(formData, 'address', MAX_TEXT_LENGTH),
      notes: readOptionalText(formData, 'notes', MAX_NOTES_LENGTH),
      openingBalance,
    },
  }
}

export async function createCustomer(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseContactFields(formData)
  if (!parsed.ok) return fail(parsed.error)

  const now = new Date()
  const [created] = await db
    .insert(customers)
    .values({
      ...parsed.value,
      businessName: readOptionalText(formData, 'businessName', MAX_TEXT_LENGTH),
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: customers.id })

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'customer.create',
    recordId: String(created.id),
    details: parsed.value.name,
  })
  revalidatePath('/customers')
  return { ok: true, message: `Added customer ${parsed.value.name}.` }
}

export async function updateCustomer(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser()
  const id = readRecordId(formData)
  if (!id) return fail('That customer does not exist.')
  const parsed = parseContactFields(formData)
  if (!parsed.ok) return fail(parsed.error)

  const [updated] = await db
    .update(customers)
    .set({
      ...parsed.value,
      businessName: readOptionalText(formData, 'businessName', MAX_TEXT_LENGTH),
      updatedAt: new Date(),
    })
    .where(eq(customers.id, id))
    .returning({ id: customers.id })
  if (!updated) return fail('That customer does not exist.')

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'customer.update',
    recordId: String(id),
    details: parsed.value.name,
  })
  revalidatePath('/customers')
  return { ok: true, message: `Saved ${parsed.value.name}.` }
}

export async function createSupplier(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseContactFields(formData)
  if (!parsed.ok) return fail(parsed.error)

  const now = new Date()
  const [created] = await db
    .insert(suppliers)
    .values({
      ...parsed.value,
      companyName: readOptionalText(formData, 'companyName', MAX_TEXT_LENGTH),
      contactPerson: readOptionalText(formData, 'contactPerson', MAX_TEXT_LENGTH),
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: suppliers.id })

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'supplier.create',
    recordId: String(created.id),
    details: parsed.value.name,
  })
  revalidatePath('/suppliers')
  return { ok: true, message: `Added supplier ${parsed.value.name}.` }
}

export async function updateSupplier(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser()
  const id = readRecordId(formData)
  if (!id) return fail('That supplier does not exist.')
  const parsed = parseContactFields(formData)
  if (!parsed.ok) return fail(parsed.error)

  const [updated] = await db
    .update(suppliers)
    .set({
      ...parsed.value,
      companyName: readOptionalText(formData, 'companyName', MAX_TEXT_LENGTH),
      contactPerson: readOptionalText(formData, 'contactPerson', MAX_TEXT_LENGTH),
      updatedAt: new Date(),
    })
    .where(eq(suppliers.id, id))
    .returning({ id: suppliers.id })
  if (!updated) return fail('That supplier does not exist.')

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'supplier.update',
    recordId: String(id),
    details: parsed.value.name,
  })
  revalidatePath('/suppliers')
  return { ok: true, message: `Saved ${parsed.value.name}.` }
}
