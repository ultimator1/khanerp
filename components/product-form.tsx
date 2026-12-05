'use client'

import { createProduct, updateProduct } from '@/app/actions/products'
import type { ActionResult } from '@/app/actions/cash'
import { Field, SubmitButton, TextAreaField } from '@/components/form-controls'
import { FormMessage } from '@/components/form-message'
import { useActionState } from 'react'

export type ProductRecord = {
  id: number
  name: string
  sku: string | null
  brand: string | null
  unit: string | null
  description: string | null
  categoryId: number | null
  purchasePrice: number | null
  sellingPrice: number | null
  wholesalePrice: number | null
  minStock: number | null
  archived: boolean | null
}

export type CategoryOption = { id: number; name: string }

type ProductFormProps = {
  categories: CategoryOption[]
  product?: ProductRecord
}

export function ProductForm({ categories, product }: ProductFormProps) {
  const [result, formAction] = useActionState<ActionResult | null, FormData>(
    product ? updateProduct : createProduct,
    null,
  )
  const idPrefix = `product-${product?.id ?? 'new'}`

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      {product ? <input type="hidden" name="id" value={product.id} /> : null}

      <Field id={`${idPrefix}-name`} name="name" label="Product name" defaultValue={product?.name} required />
      <Field id={`${idPrefix}-sku`} name="sku" label="SKU" defaultValue={product?.sku} />
      <Field id={`${idPrefix}-brand`} name="brand" label="Brand" defaultValue={product?.brand} />
      <Field id={`${idPrefix}-unit`} name="unit" label="Unit" defaultValue={product?.unit} />

      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-category`} className="text-sm font-medium text-foreground">
          Category
        </label>
        <select
          id={`${idPrefix}-category`}
          name="categoryId"
          defaultValue={product?.categoryId ?? ''}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          <option value="">No category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <Field
        id={`${idPrefix}-purchase`}
        name="purchasePrice"
        type="number"
        inputMode="decimal"
        step="0.01"
        label="Purchase price"
        defaultValue={product?.purchasePrice}
      />
      <Field
        id={`${idPrefix}-selling`}
        name="sellingPrice"
        type="number"
        inputMode="decimal"
        step="0.01"
        label="Selling price"
        defaultValue={product?.sellingPrice}
      />
      <Field
        id={`${idPrefix}-wholesale`}
        name="wholesalePrice"
        type="number"
        inputMode="decimal"
        step="0.01"
        label="Wholesale price"
        defaultValue={product?.wholesalePrice}
      />
      <Field
        id={`${idPrefix}-min-stock`}
        name="minStock"
        type="number"
        inputMode="decimal"
        step="0.01"
        label="Minimum stock"
        defaultValue={product?.minStock}
      />

      {product ? null : (
        <Field
          id={`${idPrefix}-opening-stock`}
          name="openingStock"
          type="number"
          inputMode="decimal"
          step="0.01"
          label="Opening stock"
          defaultValue={0}
        />
      )}

      {product ? (
        <div className="flex items-center gap-2">
          <input
            id={`${idPrefix}-archived`}
            name="archived"
            type="checkbox"
            defaultChecked={product.archived ?? false}
            className="size-4 accent-primary"
          />
          <label htmlFor={`${idPrefix}-archived`} className="text-sm font-medium text-foreground">
            Archived (hide from sales)
          </label>
        </div>
      ) : null}

      <div className="sm:col-span-2">
        <TextAreaField
          id={`${idPrefix}-description`}
          name="description"
          label="Description"
          defaultValue={product?.description}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <SubmitButton label={product ? 'Save product' : 'Add product'} />
        <FormMessage result={result} />
      </div>
    </form>
  )
}
