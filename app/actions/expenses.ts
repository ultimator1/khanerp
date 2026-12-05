'use server'

import type { ActionResult } from '@/app/actions/cash'
import { logActivity } from '@/lib/activity-log'
import { auth } from '@/lib/auth'
import { CASH_ACCOUNT_REQUIRED_MESSAGE, findCashAccountId, recordCashMovement } from '@/lib/cash-posting'
import { db } from '@/lib/db'
import { expenses } from '@/lib/db/schema'
import { readOptionalNumber, readOptionalText, readText } from '@/lib/form-parse'
import { isPaymentMethod, type PaymentMethod } from '@/lib/payment-methods'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

const MAX_TEXT_LENGTH = 200
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

async function requireUser() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user
}

function readPaymentMethod(formData: FormData): PaymentMethod {
  const raw = formData.get('method')
  return isPaymentMethod(raw) ? raw : 'cash'
}

function readDate(formData: FormData, key: string) {
  const value = readText(formData, key, 10)
  return DATE_PATTERN.test(value) ? value : null
}

export async function createExpense(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser()
  const category = readText(formData, 'category', MAX_TEXT_LENGTH)
  const description = readOptionalText(formData, 'description', 1000)
  const amountInput = readOptionalNumber(formData, 'amount')
  const expenseDate = readDate(formData, 'expenseDate')
  const method = readPaymentMethod(formData)

  if (!category) return { ok: false, error: 'Enter a category for the expense.' }
  if (!amountInput.valid || !amountInput.value) return { ok: false, error: 'Enter an amount greater than zero.' }
  if (!expenseDate) return { ok: false, error: 'Choose a valid date.' }
  const amount = amountInput.value

  const outcome: ActionResult = await db.transaction(async (tx): Promise<ActionResult> => {
    const cashAccountId = method === 'cash' ? await findCashAccountId(tx) : null
    if (method === 'cash' && cashAccountId === null) return { ok: false, error: CASH_ACCOUNT_REQUIRED_MESSAGE }

    const [expense] = await tx
      .insert(expenses)
      .values({
        expenseDate,
        category,
        description,
        amount,
        paymentMethod: method,
        createdBy: user.id,
        createdAt: new Date(),
      })
      .returning({ id: expenses.id })

    if (cashAccountId !== null) {
      await recordCashMovement(tx, {
        accountId: cashAccountId,
        entryType: 'withdrawal',
        amount,
        description: `Expense: ${category}`,
        referenceType: 'expense',
        referenceId: expense.id,
        createdBy: user.id,
        entryDate: expenseDate,
      })
    }

    return { ok: true, message: `Recorded ${category} expense of ${amount.toFixed(2)}.` }
  })

  if (!outcome.ok) return outcome

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'expense.create',
    recordId: category,
    details: `Amount ${amount.toFixed(2)}`,
  })
  revalidatePath('/expenses')
  if (method === 'cash') revalidatePath('/cash')
  return outcome
}
