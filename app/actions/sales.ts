'use server'

import { randomUUID } from 'crypto'
import type { ActionResult } from '@/app/actions/cash'
import { logActivity } from '@/lib/activity-log'
import { requirePermission } from '@/lib/access'
import { db } from '@/lib/db'
import {
  businessSettings,
  cashAccounts,
  customers,
  inventoryTransactions,
  ledgerEntries,
  payments,
  products,
  saleItems,
  sales,
} from '@/lib/db/schema'
import { roundMoney, readFormId, readOptionalNumber, readOptionalText, readText } from '@/lib/form-parse'
import { isPaymentMethod, type PaymentMethod } from '@/lib/payment-methods'
import { and, asc, eq, inArray } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import type { PermissionKey } from '@/lib/permissions'

const MAX_CART_LINES = 100
const MAX_TEXT_LENGTH = 200
const DEFAULT_INVOICE_PREFIX = 'INV'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

type CartLine = {
  productId: number | null
  itemName: string
  quantity: number
  unitPrice: number
  unitCost: number | null
}

type PricedLine = CartLine & {
  itemName: string
  lineTotal: number
  stockBefore: number | null
}

type SaleOutcome = { ok: true; saleId: number; invoiceNo: string; total: number } | { ok: false; error: string }

export type CreateSaleResult = { ok: true; message: string; saleId: number } | { ok: false; error: string }

export type QuickCustomerResult =
  | { ok: true; message: string; customer: { id: number; name: string } }
  | { ok: false; error: string }

function requireUser(key: PermissionKey) {
  return requirePermission(key)
}

function readPaymentMethod(formData: FormData): PaymentMethod {
  const raw = formData.get('method')
  return isPaymentMethod(raw) ? raw : 'cash'
}

function parseCart(raw: FormDataEntryValue | null): ParseResult<CartLine[]> {
  if (typeof raw !== 'string') return { ok: false, error: 'Add at least one item to the sale.' }

  let entries: unknown
  try {
    entries = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'The cart could not be read. Try again.' }
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    return { ok: false, error: 'Add at least one item to the sale.' }
  }
  if (entries.length > MAX_CART_LINES) {
    return { ok: false, error: `A sale can have at most ${MAX_CART_LINES} lines.` }
  }

  const lines: CartLine[] = []
  for (const entry of entries) {
    const line = entry as Record<string, unknown>
    const productId = Number(line.productId)
    const quantity = Number(line.quantity)
    const unitPrice = Number(line.unitPrice)
    const unitCostRaw = line.unitCost
    const unitCost = Number(unitCostRaw)
    const itemName = typeof line.itemName === 'string' ? line.itemName.trim().slice(0, MAX_TEXT_LENGTH) : ''
    const hasProduct = Number.isInteger(productId) && productId > 0

    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { ok: false, error: 'Quantities must be greater than zero.' }
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return { ok: false, error: 'Prices must be zero or more.' }
    }
    if (!hasProduct && !itemName) return { ok: false, error: 'Outside items need a name.' }

    lines.push({
      productId: hasProduct ? productId : null,
      itemName,
      quantity: roundMoney(quantity),
      unitPrice: roundMoney(unitPrice),
      unitCost: unitCostRaw === null || unitCostRaw === undefined || unitCostRaw === '' || !Number.isFinite(unitCost) || unitCost < 0
        ? null
        : roundMoney(unitCost),
    })
  }
  return { ok: true, value: lines }
}

async function postCashReceipt(
  tx: Transaction,
  input: { method: PaymentMethod; amount: number; description: string; referenceId: number; createdBy: string; entryDate: string },
) {
  if (input.method !== 'cash' || input.amount <= 0) return

  const [account] = await tx
    .select({ id: cashAccounts.id })
    .from(cashAccounts)
    .orderBy(asc(cashAccounts.id))
    .limit(1)
  if (!account) return

  await tx.insert(ledgerEntries).values({
    accountId: account.id,
    entryDate: input.entryDate,
    entryType: 'deposit',
    amount: input.amount,
    description: input.description,
    referenceType: 'sale',
    referenceId: String(input.referenceId),
    createdBy: input.createdBy,
    createdAt: new Date(),
  })
}

export async function createSale(_previous: CreateSaleResult | null, formData: FormData): Promise<CreateSaleResult> {
  const user = await requireUser('pos.edit')
  const idempotencyKey = readText(formData, 'idempotencyKey', 80) || null

  if (idempotencyKey) {
    const [existing] = await db
      .select({ id: sales.id, invoiceNo: sales.invoiceNo })
      .from(sales)
      .where(and(eq(sales.idempotencyKey, idempotencyKey), eq(sales.createdBy, user.id)))
      .limit(1)
    if (existing) {
      return { ok: true, saleId: existing.id, message: `Sale ${existing.invoiceNo ?? existing.id} is already recorded.` }
    }
  }

  const cart = parseCart(formData.get('items'))
  if (!cart.ok) return { ok: false, error: cart.error }

  const customerId = readFormId(formData, 'customerId')
  const discountInput = readOptionalNumber(formData, 'discount')
  const extraInput = readOptionalNumber(formData, 'extraCharge')
  const paidInput = readOptionalNumber(formData, 'paid')
  if (!discountInput.valid || !extraInput.valid || !paidInput.valid) {
    return { ok: false, error: 'Discount, extra charge and amount paid must be zero or more.' }
  }
  const discount = discountInput.value ?? 0
  const extraCharge = extraInput.value ?? 0
  const requestedPaid = paidInput.value ?? 0
  const method = readPaymentMethod(formData)
  const notes = readOptionalText(formData, 'notes', 1000)
  const saleDate = new Date().toISOString().slice(0, 10)
  const now = new Date()

  const outcome: SaleOutcome = await db.transaction(async (tx): Promise<SaleOutcome> => {
    const [settings] = await tx
      .select({ invoicePrefix: businessSettings.invoicePrefix, vatPercent: businessSettings.vatPercent })
      .from(businessSettings)
      .limit(1)
    const invoicePrefix = settings?.invoicePrefix || DEFAULT_INVOICE_PREFIX
    const vatPercent = Number(settings?.vatPercent ?? 0)

    if (customerId) {
      const [customer] = await tx.select({ id: customers.id }).from(customers).where(eq(customers.id, customerId)).limit(1)
      if (!customer) return { ok: false, error: 'That customer does not exist.' }
    }

    const productIds = cart.value.flatMap((line) => (line.productId ? [line.productId] : []))
    const productRows = productIds.length
      ? await tx
          .select({
            id: products.id,
            name: products.name,
            stock: products.stock,
            sellingPrice: products.sellingPrice,
            purchasePrice: products.purchasePrice,
            archived: products.archived,
          })
          .from(products)
          .where(inArray(products.id, productIds))
          .for('update')
      : []
    const productById = new Map(productRows.map((row) => [row.id, row]))

    const pricedLines: PricedLine[] = []
    for (const line of cart.value) {
      if (line.productId === null) {
        pricedLines.push({ ...line, lineTotal: roundMoney(line.quantity * line.unitPrice), stockBefore: null })
        continue
      }

      const product = productById.get(line.productId)
      if (!product || product.archived) {
        return { ok: false, error: 'A product in the cart is no longer available.' }
      }
      const stockBefore = Number(product.stock ?? 0)
      if (line.quantity > stockBefore) {
        return { ok: false, error: `Only ${stockBefore} of ${product.name} in stock.` }
      }

      const unitPrice = Number(product.sellingPrice ?? 0)
      pricedLines.push({
        productId: product.id,
        itemName: product.name,
        quantity: line.quantity,
        unitPrice,
        unitCost: product.purchasePrice === null ? null : Number(product.purchasePrice),
        lineTotal: roundMoney(line.quantity * unitPrice),
        stockBefore,
      })
    }

    const subtotal = roundMoney(pricedLines.reduce((sum, line) => sum + line.lineTotal, 0))
    const appliedDiscount = Math.min(discount, subtotal)
    const taxable = roundMoney(subtotal - appliedDiscount)
    const tax = roundMoney((taxable * vatPercent) / 100)
    const total = roundMoney(taxable + tax + extraCharge)
    const paid = Math.min(requestedPaid, total)
    const isPaidInFull = paid >= total

    if (!customerId && !isPaidInFull) {
      return { ok: false, error: 'Walk-in sales must be paid in full. Choose a customer to sell on credit.' }
    }

    const [sale] = await tx
      .insert(sales)
      .values({
        customerId,
        saleDate,
        status: 'completed',
        subtotal,
        discount: appliedDiscount,
        taxPercent: vatPercent,
        tax,
        extraCharge,
        total,
        paid,
        notes,
        idempotencyKey,
        createdBy: user.id,
        createdAt: now,
      })
      .returning({ id: sales.id })

    const invoiceNo = `${invoicePrefix}-${String(sale.id).padStart(5, '0')}`
    await tx.update(sales).set({ invoiceNo }).where(eq(sales.id, sale.id))

    await tx.insert(saleItems).values(
      pricedLines.map((line) => ({
        saleId: sale.id,
        productId: line.productId,
        itemName: line.itemName,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        unitCost: line.unitCost ?? 0,
        lineTotal: line.lineTotal,
      })),
    )

    for (const line of pricedLines) {
      if (line.productId === null || line.stockBefore === null) continue
      const newStock = roundMoney(line.stockBefore - line.quantity)
      await tx.update(products).set({ stock: newStock, updatedAt: now }).where(eq(products.id, line.productId))
      await tx.insert(inventoryTransactions).values({
        productId: line.productId,
        type: 'sale',
        quantity: line.quantity,
        previousStock: line.stockBefore,
        newStock,
        referenceType: 'sale',
        referenceId: String(sale.id),
        notes: invoiceNo,
        userId: user.id,
        createdAt: now,
      })
    }

    if (paid > 0) {
      await tx.insert(payments).values({
        partyType: 'customer',
        customerId,
        supplierId: null,
        saleId: sale.id,
        purchaseId: null,
        amount: paid,
        method,
        paymentDate: saleDate,
        note: invoiceNo,
        idempotencyKey: randomUUID(),
        createdBy: user.id,
        createdAt: now,
      })
      await postCashReceipt(tx, {
        method,
        amount: paid,
        description: `Sale ${invoiceNo}`,
        referenceId: sale.id,
        createdBy: user.id,
        entryDate: saleDate,
      })
    }

    return { ok: true, saleId: sale.id, invoiceNo, total }
  })

  if (!outcome.ok) return { ok: false, error: outcome.error }

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'sale.create',
    recordId: outcome.invoiceNo,
    details: `Total ${outcome.total.toFixed(2)}`,
  })
  revalidatePath('/sales')
  revalidatePath('/pos')
  revalidatePath('/products')
  return {
    ok: true,
    saleId: outcome.saleId,
    message: `Recorded sale ${outcome.invoiceNo} for ${outcome.total.toFixed(2)}.`,
  }
}

export async function recordSalePayment(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser('sales.edit')
  const saleId = readFormId(formData, 'saleId')
  const amountInput = readOptionalNumber(formData, 'amount')
  const method = readPaymentMethod(formData)

  if (!saleId) return { ok: false, error: 'That sale does not exist.' }
  if (!amountInput.valid || !amountInput.value) return { ok: false, error: 'Enter an amount greater than zero.' }
  const amount = amountInput.value
  const paymentDate = new Date().toISOString().slice(0, 10)
  const now = new Date()

  const outcome = await db.transaction(async (tx): Promise<SaleOutcome> => {
    const [sale] = await tx
      .select({
        id: sales.id,
        invoiceNo: sales.invoiceNo,
        customerId: sales.customerId,
        total: sales.total,
        paid: sales.paid,
      })
      .from(sales)
      .where(eq(sales.id, saleId))
      .for('update')
      .limit(1)
    if (!sale) return { ok: false, error: 'That sale does not exist.' }

    const total = Number(sale.total ?? 0)
    const paidSoFar = Number(sale.paid ?? 0)
    const due = roundMoney(total - paidSoFar)
    if (due <= 0) return { ok: false, error: 'This sale is already paid.' }
    if (amount > due) return { ok: false, error: `Only ${due.toFixed(2)} is due on this sale.` }

    const newPaid = roundMoney(paidSoFar + amount)
    const invoiceNo = sale.invoiceNo ?? String(sale.id)
    await tx
      .update(sales)
      .set({ paid: newPaid })
      .where(eq(sales.id, saleId))

    await tx.insert(payments).values({
      partyType: 'customer',
      customerId: sale.customerId,
      supplierId: null,
      saleId,
      purchaseId: null,
      amount,
      method,
      paymentDate,
      note: invoiceNo,
      idempotencyKey: randomUUID(),
      createdBy: user.id,
      createdAt: now,
    })
    await postCashReceipt(tx, {
      method,
      amount,
      description: `Payment for sale ${invoiceNo}`,
      referenceId: saleId,
      createdBy: user.id,
      entryDate: paymentDate,
    })

    return { ok: true, saleId: sale.id, invoiceNo, total: amount }
  })

  if (!outcome.ok) return { ok: false, error: outcome.error }

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'payment.sale',
    recordId: String(saleId),
    details: `Received ${amount.toFixed(2)} on ${outcome.invoiceNo}`,
  })
  revalidatePath('/sales')
  return { ok: true, message: `Recorded ${amount.toFixed(2)} on ${outcome.invoiceNo}.` }
}

export async function createQuickCustomer(
  _previous: QuickCustomerResult | null,
  formData: FormData,
): Promise<QuickCustomerResult> {
  const user = await requireUser('pos.edit')
  const name = readText(formData, 'name', MAX_TEXT_LENGTH)
  if (!name) return { ok: false, error: 'Enter the customer name.' }

  const now = new Date()
  const [created] = await db
    .insert(customers)
    .values({
      name,
      phone: readOptionalText(formData, 'phone', 50),
      businessName: null,
      email: null,
      address: null,
      notes: null,
      openingBalance: 0,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: customers.id, name: customers.name })

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'customer.quick_create',
    recordId: String(created.id),
    details: name,
  })
  revalidatePath('/customers')
  return { ok: true, message: `Added ${name}.`, customer: created }
}
