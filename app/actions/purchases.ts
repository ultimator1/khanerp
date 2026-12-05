'use server'

import { randomUUID } from 'crypto'
import type { ActionResult } from '@/app/actions/cash'
import { logActivity } from '@/lib/activity-log'
import { auth } from '@/lib/auth'
import { CASH_ACCOUNT_REQUIRED_MESSAGE, findCashAccountId, recordCashMovement } from '@/lib/cash-posting'
import { db } from '@/lib/db'
import { inventoryTransactions, payments, products, purchaseItems, purchases, suppliers } from '@/lib/db/schema'
import { readFormId, readOptionalNumber, readOptionalText, readText, roundMoney } from '@/lib/form-parse'
import { isPaymentMethod, type PaymentMethod } from '@/lib/payment-methods'
import { and, eq, inArray } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

const MAX_LINES = 100
const PURCHASE_NO_PREFIX = 'PUR'

type PurchaseLine = { productId: number; quantity: number; unitCost: number }
type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }
type PricedPurchaseLine = PurchaseLine & { name: string; stockBefore: number; lineTotal: number }
type PurchaseOutcome = { ok: true; purchaseNo: string; total: number } | { ok: false; error: string }

async function requireUser() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user
}

function readPaymentMethod(formData: FormData): PaymentMethod {
  const raw = formData.get('method')
  return isPaymentMethod(raw) ? raw : 'cash'
}

function parseLines(raw: FormDataEntryValue | null): ParseResult<PurchaseLine[]> {
  if (typeof raw !== 'string') return { ok: false, error: 'Add at least one product to the purchase.' }

  let entries: unknown
  try {
    entries = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'The purchase lines could not be read. Try again.' }
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    return { ok: false, error: 'Add at least one product to the purchase.' }
  }
  if (entries.length > MAX_LINES) {
    return { ok: false, error: `A purchase can have at most ${MAX_LINES} lines.` }
  }

  const lines: PurchaseLine[] = []
  const seenProductIds = new Set<number>()
  for (const entry of entries) {
    if (typeof entry !== 'object' || entry === null) return { ok: false, error: 'Choose a product for every line.' }
    const line = entry as Record<string, unknown>
    const productId = Number(line.productId)
    const quantity = Number(line.quantity)
    const unitCost = Number(line.unitCost)

    if (!Number.isInteger(productId) || productId <= 0) return { ok: false, error: 'Choose a product for every line.' }
    if (seenProductIds.has(productId)) {
      return { ok: false, error: 'Each product can appear only once per purchase.' }
    }
    if (!Number.isFinite(quantity) || quantity <= 0) return { ok: false, error: 'Quantities must be greater than zero.' }
    if (!Number.isFinite(unitCost) || unitCost < 0) return { ok: false, error: 'Unit costs must be zero or more.' }

    seenProductIds.add(productId)
    lines.push({ productId, quantity: roundMoney(quantity), unitCost: roundMoney(unitCost) })
  }
  return { ok: true, value: lines }
}

export async function createPurchase(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser()
  const idempotencyKey = readText(formData, 'idempotencyKey', 80) || null

  if (idempotencyKey) {
    const [existing] = await db
      .select({ id: purchases.id, purchaseNo: purchases.purchaseNo })
      .from(purchases)
      .where(and(eq(purchases.idempotencyKey, idempotencyKey), eq(purchases.createdBy, user.id)))
      .limit(1)
    if (existing) return { ok: true, message: `Purchase ${existing.purchaseNo ?? existing.id} is already recorded.` }
  }

  const supplierId = readFormId(formData, 'supplierId')
  if (!supplierId) return { ok: false, error: 'Choose a supplier.' }

  const lines = parseLines(formData.get('items'))
  if (!lines.ok) return { ok: false, error: lines.error }

  const discountInput = readOptionalNumber(formData, 'discount')
  const extraInput = readOptionalNumber(formData, 'extraCost')
  const paidInput = readOptionalNumber(formData, 'paid')
  if (!discountInput.valid || !extraInput.valid || !paidInput.valid) {
    return { ok: false, error: 'Discount, extra cost and amount paid must be zero or more.' }
  }
  const discount = discountInput.value ?? 0
  const extraCost = extraInput.value ?? 0
  const requestedPaid = paidInput.value ?? 0
  const method = readPaymentMethod(formData)
  const notes = readOptionalText(formData, 'notes', 1000)
  const purchaseDate = new Date().toISOString().slice(0, 10)
  const now = new Date()

  const outcome = await db.transaction(async (tx): Promise<PurchaseOutcome> => {
    const [supplier] = await tx
      .select({ id: suppliers.id })
      .from(suppliers)
      .where(eq(suppliers.id, supplierId))
      .limit(1)
    if (!supplier) return { ok: false, error: 'That supplier does not exist.' }

    const productRows = await tx
      .select({ id: products.id, name: products.name, stock: products.stock, archived: products.archived })
      .from(products)
      .where(inArray(products.id, lines.value.map((line) => line.productId)))
      .for('update')
    const productById = new Map(productRows.map((row) => [row.id, row]))

    const pricedLines: PricedPurchaseLine[] = []
    for (const line of lines.value) {
      const product = productById.get(line.productId)
      if (!product || product.archived) {
        return { ok: false, error: 'A product in the purchase is no longer available.' }
      }
      pricedLines.push({
        ...line,
        name: product.name,
        stockBefore: Number(product.stock ?? 0),
        lineTotal: roundMoney(line.quantity * line.unitCost),
      })
    }

    const subtotal = roundMoney(pricedLines.reduce((sum, line) => sum + line.lineTotal, 0))
    const appliedDiscount = Math.min(discount, subtotal)
    const total = roundMoney(subtotal - appliedDiscount + extraCost)
    const paid = Math.min(requestedPaid, total)
    const status = paid >= total ? 'paid' : paid > 0 ? 'partial' : 'unpaid'

    const needsCashAccount = paid > 0 && method === 'cash'
    const cashAccountId = needsCashAccount ? await findCashAccountId(tx) : null
    if (needsCashAccount && cashAccountId === null) return { ok: false, error: CASH_ACCOUNT_REQUIRED_MESSAGE }

    const [purchase] = await tx
      .insert(purchases)
      .values({
        supplierId,
        purchaseDate,
        status,
        subtotal,
        discount: appliedDiscount,
        extraCost,
        total,
        paid,
        notes,
        idempotencyKey,
        createdBy: user.id,
        createdAt: now,
      })
      .returning({ id: purchases.id })

    const purchaseNo = `${PURCHASE_NO_PREFIX}-${String(purchase.id).padStart(5, '0')}`
    await tx.update(purchases).set({ purchaseNo }).where(eq(purchases.id, purchase.id))

    await tx.insert(purchaseItems).values(
      pricedLines.map((line) => ({
        purchaseId: purchase.id,
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost,
        lineTotal: line.lineTotal,
      })),
    )

    for (const line of pricedLines) {
      const newStock = roundMoney(line.stockBefore + line.quantity)
      await tx
        .update(products)
        .set({ stock: newStock, purchasePrice: line.unitCost, updatedAt: now })
        .where(eq(products.id, line.productId))
      await tx.insert(inventoryTransactions).values({
        productId: line.productId,
        type: 'purchase',
        quantity: line.quantity,
        previousStock: line.stockBefore,
        newStock,
        referenceType: 'purchase',
        referenceId: String(purchase.id),
        notes: purchaseNo,
        userId: user.id,
        createdAt: now,
      })
    }

    if (paid > 0) {
      await tx.insert(payments).values({
        partyType: 'supplier',
        customerId: null,
        supplierId,
        saleId: null,
        purchaseId: purchase.id,
        amount: paid,
        method,
        paymentDate: purchaseDate,
        note: purchaseNo,
        idempotencyKey: randomUUID(),
        createdBy: user.id,
        createdAt: now,
      })
    }
    if (cashAccountId !== null) {
      await recordCashMovement(tx, {
        accountId: cashAccountId,
        entryType: 'withdrawal',
        amount: paid,
        description: `Purchase ${purchaseNo}`,
        referenceType: 'purchase',
        referenceId: purchase.id,
        createdBy: user.id,
        entryDate: purchaseDate,
      })
    }

    return { ok: true, purchaseNo, total }
  })

  if (!outcome.ok) return { ok: false, error: outcome.error }

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'purchase.create',
    recordId: outcome.purchaseNo,
    details: `Total ${outcome.total.toFixed(2)}`,
  })
  revalidatePath('/purchases')
  revalidatePath('/products')
  revalidatePath('/cash')
  return { ok: true, message: `Recorded purchase ${outcome.purchaseNo} for ${outcome.total.toFixed(2)}.` }
}

export async function recordPurchasePayment(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser()
  const purchaseId = readFormId(formData, 'purchaseId')
  const amountInput = readOptionalNumber(formData, 'amount')
  const method = readPaymentMethod(formData)

  if (!purchaseId) return { ok: false, error: 'That purchase does not exist.' }
  if (!amountInput.valid || !amountInput.value) return { ok: false, error: 'Enter an amount greater than zero.' }
  const amount = amountInput.value
  const paymentDate = new Date().toISOString().slice(0, 10)
  const now = new Date()

  const outcome = await db.transaction(async (tx): Promise<PurchaseOutcome> => {
    const [purchase] = await tx
      .select({
        id: purchases.id,
        purchaseNo: purchases.purchaseNo,
        supplierId: purchases.supplierId,
        total: purchases.total,
        paid: purchases.paid,
      })
      .from(purchases)
      .where(eq(purchases.id, purchaseId))
      .for('update')
      .limit(1)
    if (!purchase) return { ok: false, error: 'That purchase does not exist.' }

    const total = Number(purchase.total ?? 0)
    const paidSoFar = Number(purchase.paid ?? 0)
    const due = roundMoney(total - paidSoFar)
    if (due <= 0) return { ok: false, error: 'This purchase is already paid.' }
    if (amount > due) return { ok: false, error: `Only ${due.toFixed(2)} is due on this purchase.` }

    const cashAccountId = method === 'cash' ? await findCashAccountId(tx) : null
    if (method === 'cash' && cashAccountId === null) return { ok: false, error: CASH_ACCOUNT_REQUIRED_MESSAGE }

    const purchaseNo = purchase.purchaseNo ?? String(purchase.id)
    const newPaid = roundMoney(paidSoFar + amount)
    await tx
      .update(purchases)
      .set({ paid: newPaid, status: newPaid >= total ? 'paid' : 'partial' })
      .where(eq(purchases.id, purchaseId))

    await tx.insert(payments).values({
      partyType: 'supplier',
      customerId: null,
      supplierId: purchase.supplierId,
      saleId: null,
      purchaseId,
      amount,
      method,
      paymentDate,
      note: purchaseNo,
      idempotencyKey: randomUUID(),
      createdBy: user.id,
      createdAt: now,
    })
    if (cashAccountId !== null) {
      await recordCashMovement(tx, {
        accountId: cashAccountId,
        entryType: 'withdrawal',
        amount,
        description: `Payment to supplier for ${purchaseNo}`,
        referenceType: 'purchase',
        referenceId: purchaseId,
        createdBy: user.id,
        entryDate: paymentDate,
      })
    }

    return { ok: true, purchaseNo, total: amount }
  })

  if (!outcome.ok) return { ok: false, error: outcome.error }

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'payment.purchase',
    recordId: String(purchaseId),
    details: `Paid ${amount.toFixed(2)} on ${outcome.purchaseNo}`,
  })
  revalidatePath('/purchases')
  revalidatePath('/cash')
  return { ok: true, message: `Recorded ${amount.toFixed(2)} paid on ${outcome.purchaseNo}.` }
}
