'use server'

import type { ActionResult } from '@/app/actions/cash'
import { logActivity } from '@/lib/activity-log'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { inventoryTransactions, products } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

const MAX_TEXT_LENGTH = 200
const ADJUSTMENT_TYPES = ['increase', 'decrease'] as const
type AdjustmentType = (typeof ADJUSTMENT_TYPES)[number]

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

type ProductFields = {
  name: string
  sku: string | null
  brand: string | null
  description: string | null
  unit: string | null
  categoryId: number | null
  purchasePrice: number | null
  sellingPrice: number | null
  wholesalePrice: number | null
  minStock: number | null
}

type OptionalNumber = { valid: boolean; value: number | null }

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

function readFormId(formData: FormData, key: string) {
  const id = Number(formData.get(key))
  return Number.isInteger(id) && id > 0 ? id : null
}

function readOptionalNumber(formData: FormData, key: string): OptionalNumber {
  const raw = readText(formData, key, 20)
  if (!raw) return { valid: true, value: null }

  const value = Number(raw)
  if (!Number.isFinite(value) || value < 0) return { valid: false, value: null }
  return { valid: true, value: Math.round(value * 100) / 100 }
}

function isAdjustmentType(value: unknown): value is AdjustmentType {
  return typeof value === 'string' && (ADJUSTMENT_TYPES as readonly string[]).includes(value)
}

function parseProductFields(formData: FormData): ParseResult<ProductFields> {
  const name = readText(formData, 'name', MAX_TEXT_LENGTH)
  const purchasePrice = readOptionalNumber(formData, 'purchasePrice')
  const sellingPrice = readOptionalNumber(formData, 'sellingPrice')
  const wholesalePrice = readOptionalNumber(formData, 'wholesalePrice')
  const minStock = readOptionalNumber(formData, 'minStock')

  if (!name) return { ok: false, error: 'Enter a product name.' }
  if (![purchasePrice, sellingPrice, wholesalePrice, minStock].every((field) => field.valid)) {
    return { ok: false, error: 'Prices and minimum stock must be zero or more.' }
  }

  const categoryId = readFormId(formData, 'categoryId')

  return {
    ok: true,
    value: {
      name,
      sku: readOptionalText(formData, 'sku', 80),
      brand: readOptionalText(formData, 'brand', MAX_TEXT_LENGTH),
      description: readOptionalText(formData, 'description', 1000),
      unit: readOptionalText(formData, 'unit', 30),
      categoryId,
      purchasePrice: purchasePrice.value,
      sellingPrice: sellingPrice.value,
      wholesalePrice: wholesalePrice.value,
      minStock: minStock.value,
    },
  }
}

export async function createProduct(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseProductFields(formData)
  if (!parsed.ok) return fail(parsed.error)

  const openingStock = readOptionalNumber(formData, 'openingStock')
  if (!openingStock.valid) return fail('Opening stock must be zero or more.')
  const stock = openingStock.value ?? 0

  const now = new Date()
  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(products)
      .values({ ...parsed.value, stock, archived: false, createdAt: now, updatedAt: now })
      .returning({ id: products.id })

    if (stock > 0) {
      await tx.insert(inventoryTransactions).values({
        productId: row.id,
        type: 'opening',
        quantity: stock,
        previousStock: 0,
        newStock: stock,
        referenceType: 'product',
        referenceId: String(row.id),
        notes: 'Opening stock',
        userId: user.id,
        createdAt: now,
      })
    }
    return row
  })

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'product.create',
    recordId: String(created.id),
    details: parsed.value.name,
  })
  revalidatePath('/products')
  return { ok: true, message: `Added ${parsed.value.name}.` }
}

export async function updateProduct(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser()
  const id = readFormId(formData, 'id')
  if (!id) return fail('That product does not exist.')
  const parsed = parseProductFields(formData)
  if (!parsed.ok) return fail(parsed.error)

  const [updated] = await db
    .update(products)
    .set({ ...parsed.value, archived: formData.get('archived') === 'on', updatedAt: new Date() })
    .where(eq(products.id, id))
    .returning({ id: products.id })
  if (!updated) return fail('That product does not exist.')

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'product.update',
    recordId: String(id),
    details: parsed.value.name,
  })
  revalidatePath('/products')
  return { ok: true, message: `Saved ${parsed.value.name}.` }
}

export async function adjustStock(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser()
  const productId = readFormId(formData, 'productId')
  const adjustmentType = formData.get('type')
  const quantity = readOptionalNumber(formData, 'quantity').value
  const notes = readOptionalText(formData, 'notes', MAX_TEXT_LENGTH)

  if (!productId) return fail('Choose a product.')
  if (!isAdjustmentType(adjustmentType)) return fail('Choose increase or decrease.')
  if (!quantity) return fail('Enter a quantity greater than zero.')

  const delta = adjustmentType === 'increase' ? quantity : -quantity

  const outcome = await db.transaction(async (tx) => {
    const [product] = await tx
      .select({ name: products.name, stock: products.stock })
      .from(products)
      .where(eq(products.id, productId))
      .for('update')
      .limit(1)
    if (!product) return { ok: false as const, error: 'That product does not exist.' }

    const previousStock = Number(product.stock ?? 0)
    const newStock = Math.round((previousStock + delta) * 100) / 100
    if (newStock < 0) {
      return { ok: false as const, error: `Only ${previousStock} in stock. Reduce the quantity.` }
    }

    await tx
      .update(products)
      .set({ stock: newStock, updatedAt: new Date() })
      .where(eq(products.id, productId))
    await tx.insert(inventoryTransactions).values({
      productId,
      type: adjustmentType,
      quantity,
      previousStock,
      newStock,
      referenceType: 'manual',
      referenceId: String(productId),
      notes,
      userId: user.id,
      createdAt: new Date(),
    })
    return { ok: true as const, name: product.name, newStock }
  })

  if (!outcome.ok) return fail(outcome.error)

  await logActivity({
    userId: user.id,
    userName: user.name ?? user.email ?? null,
    action: 'stock.adjust',
    recordId: String(productId),
    details: `${adjustmentType} ${quantity} to ${outcome.newStock}`,
  })
  revalidatePath('/products')
  return { ok: true, message: `Stock for ${outcome.name} is now ${outcome.newStock}.` }
}
