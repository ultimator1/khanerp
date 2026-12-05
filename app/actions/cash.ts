'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { cashAccounts, ledgerEntries } from '@/lib/db/schema'
import { ENTRY_TYPES, type EntryType } from '@/lib/cash-constants'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

export type ActionResult = { ok: true; message: string } | { ok: false; error: string }

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const UNIQUE_VIOLATION = '23505'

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

function readAmount(formData: FormData, key: string, allowZero: boolean) {
  const amount = Math.round(Number(formData.get(key)) * 100) / 100
  if (!Number.isFinite(amount) || amount < 0) return null
  if (!allowZero && amount === 0) return null
  return amount
}

function readDate(formData: FormData, key: string) {
  const value = readText(formData, key, 10)
  return DATE_PATTERN.test(value) ? value : null
}

function isEntryType(value: unknown): value is EntryType {
  return typeof value === 'string' && (ENTRY_TYPES as readonly string[]).includes(value)
}

export async function createCashAccount(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireUser()
  const name = readText(formData, 'name', 100)
  if (!name) return fail('Enter a name for the cash account.')

  await db.insert(cashAccounts).values({ name })
  revalidatePath('/cash')
  return { ok: true, message: `Created ${name}.` }
}

export async function recordLedgerEntry(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser()
  const accountId = Number(formData.get('accountId'))
  const entryType = formData.get('entryType')
  const amount = readAmount(formData, 'amount', entryType === 'opening_balance')
  const entryDate = readDate(formData, 'entryDate')
  const description = readText(formData, 'description', 200)

  if (!Number.isInteger(accountId) || accountId <= 0) return fail('Choose a cash account.')
  if (!isEntryType(entryType)) return fail('Choose an entry type.')
  if (amount === null) {
    return fail(
      entryType === 'opening_balance'
        ? 'Enter an opening balance of zero or more.'
        : 'Enter an amount greater than zero.',
    )
  }
  if (!entryDate) return fail('Choose a valid date.')

  const [account] = await db
    .select({ id: cashAccounts.id })
    .from(cashAccounts)
    .where(eq(cashAccounts.id, accountId))
    .limit(1)
  if (!account) return fail('That cash account does not exist.')

  try {
    await db.insert(ledgerEntries).values({
      accountId,
      entryDate,
      entryType,
      amount,
      description: description || defaultDescription(entryType),
      createdBy: user.id,
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fail(
        'An opening balance is already recorded for this account. Record a deposit or withdrawal instead.',
      )
    }
    throw error
  }

  revalidatePath('/cash')
  return { ok: true, message: 'Ledger entry saved.' }
}

function defaultDescription(entryType: EntryType) {
  return entryType === 'opening_balance' ? 'Opening balance' : ''
}

function isUniqueViolation(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === UNIQUE_VIOLATION
}
