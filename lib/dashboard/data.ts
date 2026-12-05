import { can, type Access } from '@/lib/access'
import { pool } from '@/lib/db'
import {
  addDays,
  spanDays,
  type DashboardFilters,
  type DateRange,
} from '@/lib/dashboard/period'

const num = (value: unknown) => Number(value ?? 0)
const round2 = (value: number) => Math.round(value * 100) / 100

class Params {
  values: unknown[] = []
  add(value: unknown) {
    this.values.push(value)
    return `$${this.values.length}`
  }
}

async function rows<T = Record<string, unknown>>(text: string, params: Params): Promise<T[]> {
  const result = await pool.query(text, params.values)
  return result.rows as T[]
}

export type Scope = {
  sales: boolean
  purchases: boolean
  expenses: boolean
  cash: boolean
  products: boolean
  profit: boolean
  customers: boolean
  suppliers: boolean
  activity: boolean
  ownOnly: string | null
}

export function buildScope(access: Access): Scope {
  const restricted = access.role === 'cashier' || access.role === 'staff'
  return {
    sales: can(access, 'sales.view'),
    purchases: can(access, 'purchases.view'),
    expenses: can(access, 'expenses.view'),
    cash: can(access, 'cash.view'),
    products: can(access, 'products.view'),
    profit: can(access, 'reports.view'),
    customers: can(access, 'customers.view'),
    suppliers: can(access, 'suppliers.view'),
    activity: can(access, 'activity.view'),
    ownOnly: restricted ? access.id : null,
  }
}

type Context = { filters: DashboardFilters; scope: Scope; salesperson: string; today: string }

const hasItemFilter = (f: DashboardFilters) => Boolean(f.product || f.category || f.brand)

function saleWhere(p: Params, range: DateRange, ctx: Context, alias = 's') {
  const parts = [
    `${alias}.sale_date between ${p.add(range.from)} and ${p.add(range.to)}`,
    `${alias}.status = ${p.add(ctx.filters.status)}`,
  ]
  if (ctx.filters.customer) parts.push(`${alias}.customer_id = ${p.add(ctx.filters.customer)}`)
  if (ctx.salesperson) parts.push(`${alias}.created_by = ${p.add(ctx.salesperson)}`)
  return parts.join(' and ')
}

function itemWhere(p: Params, ctx: Context) {
  const parts: string[] = []
  if (ctx.filters.product) parts.push(`p.id = ${p.add(ctx.filters.product)}`)
  if (ctx.filters.category) parts.push(`p.category_id = ${p.add(ctx.filters.category)}`)
  if (ctx.filters.brand) parts.push(`p.brand = ${p.add(ctx.filters.brand)}`)
  return parts.length ? ` and ${parts.join(' and ')}` : ''
}

function purchaseWhere(p: Params, range: DateRange, ctx: Context, alias = 'pu') {
  const parts = [
    `${alias}.purchase_date between ${p.add(range.from)} and ${p.add(range.to)}`,
    `${alias}.status = ${p.add(ctx.filters.status)}`,
  ]
  if (ctx.filters.supplier) parts.push(`${alias}.supplier_id = ${p.add(ctx.filters.supplier)}`)
  return parts.join(' and ')
}

// Share of an invoice-level discount that belongs to each line, so line figures reconcile with invoices.
const NET_LINE = `i.line_total * case when coalesce(s.subtotal, 0) > 0 then greatest(s.subtotal - coalesce(s.discount, 0), 0) / s.subtotal else 1 end`
const COST_KNOWN = `coalesce(i.unit_cost, 0) > 0`

export type Summary = {
  salesTotal: number
  invoiceCount: number
  discount: number
  tax: number
  units: number
  netRevenue: number
  knownRevenue: number
  knownCost: number
  grossProfit: number
  costCoverage: number | null
  collections: number
  collectionsCount: number
  supplierPayments: number
  purchasesTotal: number
  purchasesCount: number
  expenses: number
  expensesCount: number
  operatingProfit: number
  cashIn: number
  cashOut: number
  netCashFlow: number
  cancelledCount: number
  cancelledTotal: number
  averageSale: number
}

async function summarize(range: DateRange, ctx: Context): Promise<Summary> {
  const { scope, filters } = ctx

  const invoiceQuery = async () => {
    if (!scope.sales) return null
    const p = new Params()
    const [row] = await rows(
      `select count(*)::int cnt, coalesce(sum(s.total),0) total, coalesce(sum(s.discount),0) discount, coalesce(sum(s.tax),0) tax
       from sales s where ${saleWhere(p, range, ctx)}`,
      p,
    )
    return row
  }

  const lineQuery = async () => {
    if (!scope.sales) return null
    const p = new Params()
    const where = saleWhere(p, range, ctx)
    const [row] = await rows(
      `select coalesce(sum(i.quantity),0) units,
              coalesce(sum(${NET_LINE}),0) net_revenue,
              coalesce(sum(case when ${COST_KNOWN} then ${NET_LINE} end),0) known_revenue,
              coalesce(sum(case when ${COST_KNOWN} then i.quantity * i.unit_cost end),0) known_cost
       from sale_items i join sales s on s.id = i.sale_id left join products p on p.id = i.product_id
       where ${where}${itemWhere(p, ctx)}`,
      p,
    )
    return row
  }

  const paymentQuery = async (partyType: 'customer' | 'supplier') => {
    if (partyType === 'customer' ? !scope.sales : !scope.purchases) return null
    const p = new Params()
    const parts = [
      `pay.party_type = ${p.add(partyType)}`,
      `pay.payment_date between ${p.add(range.from)} and ${p.add(range.to)}`,
    ]
    if (filters.method) parts.push(`pay.method = ${p.add(filters.method)}`)
    if (partyType === 'customer' && filters.customer) parts.push(`pay.customer_id = ${p.add(filters.customer)}`)
    if (partyType === 'customer' && ctx.salesperson) parts.push(`pay.created_by = ${p.add(ctx.salesperson)}`)
    if (partyType === 'supplier' && filters.supplier) parts.push(`pay.supplier_id = ${p.add(filters.supplier)}`)
    const [row] = await rows(
      `select count(*)::int cnt, coalesce(sum(pay.amount),0) total from payments pay where ${parts.join(' and ')}`,
      p,
    )
    return row
  }

  const purchaseQuery = async () => {
    if (!scope.purchases) return null
    const p = new Params()
    const [row] = await rows(
      `select count(*)::int cnt, coalesce(sum(pu.total),0) total from purchases pu where ${purchaseWhere(p, range, ctx)}`,
      p,
    )
    return row
  }

  const expenseQuery = async () => {
    if (!scope.expenses) return null
    const p = new Params()
    const parts = [`e.expense_date between ${p.add(range.from)} and ${p.add(range.to)}`]
    if (filters.method) parts.push(`e.payment_method = ${p.add(filters.method)}`)
    const [row] = await rows(
      `select count(*)::int cnt, coalesce(sum(e.amount),0) total from expenses e where ${parts.join(' and ')}`,
      p,
    )
    return row
  }

  const cancelledQuery = async () => {
    if (!scope.sales) return null
    const p = new Params()
    const parts = [`s.sale_date between ${p.add(range.from)} and ${p.add(range.to)}`, `s.status = 'cancelled'`]
    if (filters.customer) parts.push(`s.customer_id = ${p.add(filters.customer)}`)
    if (ctx.salesperson) parts.push(`s.created_by = ${p.add(ctx.salesperson)}`)
    const [row] = await rows(
      `select count(*)::int cnt, coalesce(sum(s.total),0) total from sales s where ${parts.join(' and ')}`,
      p,
    )
    return row
  }

  const [invoice, line, receipts, supplierPaid, purchase, expense, cancelled] = await Promise.all([
    invoiceQuery(),
    lineQuery(),
    paymentQuery('customer'),
    paymentQuery('supplier'),
    purchaseQuery(),
    expenseQuery(),
    cancelledQuery(),
  ])

  const netRevenue = num(line?.net_revenue)
  const knownRevenue = num(line?.known_revenue)
  const knownCost = num(line?.known_cost)
  const salesTotal = hasItemFilter(filters) ? netRevenue : num(invoice?.total)
  const invoiceCount = num(invoice?.cnt)
  const grossProfit = knownRevenue - knownCost
  const expenses = num(expense?.total)
  const cashIn = num(receipts?.total)
  const cashOut = num(supplierPaid?.total) + expenses

  return {
    salesTotal: round2(salesTotal),
    invoiceCount,
    discount: round2(num(invoice?.discount)),
    tax: round2(num(invoice?.tax)),
    units: num(line?.units),
    netRevenue: round2(netRevenue),
    knownRevenue: round2(knownRevenue),
    knownCost: round2(knownCost),
    grossProfit: round2(grossProfit),
    costCoverage: netRevenue > 0 ? knownRevenue / netRevenue : null,
    collections: round2(cashIn),
    collectionsCount: num(receipts?.cnt),
    supplierPayments: round2(num(supplierPaid?.total)),
    purchasesTotal: round2(num(purchase?.total)),
    purchasesCount: num(purchase?.cnt),
    expenses: round2(expenses),
    expensesCount: num(expense?.cnt),
    operatingProfit: round2(grossProfit - expenses),
    cashIn: round2(cashIn),
    cashOut: round2(cashOut),
    netCashFlow: round2(cashIn - cashOut),
    cancelledCount: num(cancelled?.cnt),
    cancelledTotal: round2(num(cancelled?.total)),
    averageSale: invoiceCount > 0 ? round2(num(invoice?.total) / invoiceCount) : 0,
  }
}

export type SeriesPoint = {
  key: string
  label: string
  sales: number
  collections: number
  expenses: number
  purchases: number
  previousSales: number | null
}

function monthKeys(range: DateRange) {
  const keys: string[] = []
  let year = Number(range.from.slice(0, 4))
  let month = Number(range.from.slice(5, 7))
  const endYear = Number(range.to.slice(0, 4))
  const endMonth = Number(range.to.slice(5, 7))
  while (year < endYear || (year === endYear && month <= endMonth)) {
    keys.push(`${year}-${String(month).padStart(2, '0')}`)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return keys
}

function dayKeys(range: DateRange) {
  const keys: string[] = []
  for (let day = range.from; day <= range.to; day = addDays(day, 1)) keys.push(day)
  return keys
}

async function bucketTotals(range: DateRange, ctx: Context, monthly: boolean) {
  const { scope, filters } = ctx
  const bucket = (column: string) =>
    monthly ? `to_char(date_trunc('month', ${column}), 'YYYY-MM')` : `to_char(${column}, 'YYYY-MM-DD')`

  const salesRows = async () => {
    if (!scope.sales) return []
    const p = new Params()
    if (hasItemFilter(filters)) {
      return rows<{ b: string; v: string }>(
        `select ${bucket('s.sale_date')} b, sum(${NET_LINE}) v
         from sale_items i join sales s on s.id = i.sale_id left join products p on p.id = i.product_id
         where ${saleWhere(p, range, ctx)}${itemWhere(p, ctx)} group by 1`,
        p,
      )
    }
    return rows<{ b: string; v: string }>(
      `select ${bucket('s.sale_date')} b, sum(s.total) v from sales s where ${saleWhere(p, range, ctx)} group by 1`,
      p,
    )
  }

  const collectionRows = async () => {
    if (!scope.sales) return []
    const p = new Params()
    const parts = [
      `pay.party_type = 'customer'`,
      `pay.payment_date between ${p.add(range.from)} and ${p.add(range.to)}`,
    ]
    if (filters.method) parts.push(`pay.method = ${p.add(filters.method)}`)
    if (filters.customer) parts.push(`pay.customer_id = ${p.add(filters.customer)}`)
    if (ctx.salesperson) parts.push(`pay.created_by = ${p.add(ctx.salesperson)}`)
    return rows<{ b: string; v: string }>(
      `select ${bucket('pay.payment_date')} b, sum(pay.amount) v from payments pay where ${parts.join(' and ')} group by 1`,
      p,
    )
  }

  const expenseRows = async () => {
    if (!scope.expenses) return []
    const p = new Params()
    const parts = [`e.expense_date between ${p.add(range.from)} and ${p.add(range.to)}`]
    if (filters.method) parts.push(`e.payment_method = ${p.add(filters.method)}`)
    return rows<{ b: string; v: string }>(
      `select ${bucket('e.expense_date')} b, sum(e.amount) v from expenses e where ${parts.join(' and ')} group by 1`,
      p,
    )
  }

  const purchaseRows = async () => {
    if (!scope.purchases) return []
    const p = new Params()
    return rows<{ b: string; v: string }>(
      `select ${bucket('pu.purchase_date')} b, sum(pu.total) v from purchases pu where ${purchaseWhere(p, range, ctx)} group by 1`,
      p,
    )
  }

  const [sales, collections, expenses, purchases] = await Promise.all([
    salesRows(),
    collectionRows(),
    expenseRows(),
    purchaseRows(),
  ])
  const toMap = (list: { b: string; v: string }[]) => new Map(list.map((row) => [row.b, num(row.v)]))
  return { sales: toMap(sales), collections: toMap(collections), expenses: toMap(expenses), purchases: toMap(purchases) }
}

async function buildSeries(range: DateRange, previous: DateRange | null, ctx: Context): Promise<SeriesPoint[]> {
  const monthly = spanDays(range) > 92
  const keys = monthly ? monthKeys(range) : dayKeys(range)
  const current = await bucketTotals(range, ctx, monthly)
  const earlier = previous ? await bucketTotals(previous, ctx, monthly) : null
  const previousKeys = previous ? (monthly ? monthKeys(previous) : dayKeys(previous)) : []

  return keys.map((key, index) => {
    const previousKey = previousKeys[index]
    return {
      key,
      label: monthly ? key : key.slice(5),
      sales: round2(current.sales.get(key) ?? 0),
      collections: round2(current.collections.get(key) ?? 0),
      expenses: round2(current.expenses.get(key) ?? 0),
      purchases: round2(current.purchases.get(key) ?? 0),
      previousSales: earlier && previousKey ? round2(earlier.sales.get(previousKey) ?? 0) : null,
    }
  })
}

export type MonthlyPoint = { month: string; sales: number; expenses: number; profit: number }

async function buildMonthly(year: number, ctx: Context): Promise<MonthlyPoint[]> {
  const { scope, filters } = ctx
  const range = { from: `${year}-01-01`, to: `${year}-12-31` }

  const salesRows = async () => {
    if (!scope.sales) return []
    const p = new Params()
    return rows<{ b: string; revenue: string; known_revenue: string; known_cost: string }>(
      `select to_char(s.sale_date, 'MM') b,
              coalesce(sum(${NET_LINE}),0) revenue,
              coalesce(sum(case when ${COST_KNOWN} then ${NET_LINE} end),0) known_revenue,
              coalesce(sum(case when ${COST_KNOWN} then i.quantity * i.unit_cost end),0) known_cost
       from sale_items i join sales s on s.id = i.sale_id left join products p on p.id = i.product_id
       where ${saleWhere(p, range, ctx)}${itemWhere(p, ctx)} group by 1`,
      p,
    )
  }
  const expenseRows = async () => {
    if (!scope.expenses) return []
    const p = new Params()
    const parts = [`e.expense_date between ${p.add(range.from)} and ${p.add(range.to)}`]
    if (filters.method) parts.push(`e.payment_method = ${p.add(filters.method)}`)
    return rows<{ b: string; v: string }>(
      `select to_char(e.expense_date, 'MM') b, sum(e.amount) v from expenses e where ${parts.join(' and ')} group by 1`,
      p,
    )
  }

  const [sales, expenses] = await Promise.all([salesRows(), expenseRows()])
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return names.map((name, index) => {
    const key = String(index + 1).padStart(2, '0')
    const sale = sales.find((row) => row.b === key)
    const expense = num(expenses.find((row) => row.b === key)?.v)
    const gross = num(sale?.known_revenue) - num(sale?.known_cost)
    return {
      month: name,
      sales: round2(num(sale?.revenue)),
      expenses: round2(expense),
      profit: round2(gross - expense),
    }
  })
}

export type Slice = { name: string; value: number }
export type ProductRow = { name: string; units: number; revenue: number; profit: number | null }
export type PartyRow = { id: number | null; name: string; invoices: number; total: number; due: number }
export type PersonRow = { id: string; name: string; invoices: number; total: number }
export type RecentSale = { id: number; invoiceNo: string; customer: string; date: string; total: number; paid: number; status: string }
export type RecentMoney = { id: number; label: string; detail: string; date: string; amount: number }
export type LowStockRow = { id: number; name: string; stock: number; minStock: number; unit: string }
export type AgingBucket = { label: string; amount: number; count: number }
export type CashAccountRow = { id: number; name: string; balance: number }
export type ActivityRow = { id: number; userName: string; action: string; details: string; at: string }

export type Alert = { id: string; level: 'critical' | 'warning' | 'info'; title: string; detail: string; href: string }

async function breakdowns(range: DateRange, ctx: Context) {
  const { scope, filters } = ctx

  const methodSlices = async () => {
    if (!scope.sales) return []
    const p = new Params()
    const parts = [
      `pay.party_type = 'customer'`,
      `pay.payment_date between ${p.add(range.from)} and ${p.add(range.to)}`,
    ]
    if (filters.method) parts.push(`pay.method = ${p.add(filters.method)}`)
    if (filters.customer) parts.push(`pay.customer_id = ${p.add(filters.customer)}`)
    if (ctx.salesperson) parts.push(`pay.created_by = ${p.add(ctx.salesperson)}`)
    return rows<{ name: string; v: string }>(
      `select coalesce(pay.method,'other') name, sum(pay.amount) v from payments pay where ${parts.join(' and ')} group by 1 order by 2 desc`,
      p,
    )
  }

  const expenseSlices = async () => {
    if (!scope.expenses) return []
    const p = new Params()
    const parts = [`e.expense_date between ${p.add(range.from)} and ${p.add(range.to)}`]
    if (filters.method) parts.push(`e.payment_method = ${p.add(filters.method)}`)
    return rows<{ name: string; v: string }>(
      `select coalesce(nullif(e.category,''),'Uncategorised') name, sum(e.amount) v from expenses e where ${parts.join(' and ')} group by 1 order by 2 desc limit 8`,
      p,
    )
  }

  const productRows = async () => {
    if (!scope.sales) return []
    const p = new Params()
    return rows<{ name: string; units: string; revenue: string; known_revenue: string; known_cost: string }>(
      `select coalesce(p.name, i.item_name, 'Item') name,
              sum(i.quantity) units,
              sum(${NET_LINE}) revenue,
              coalesce(sum(case when ${COST_KNOWN} then ${NET_LINE} end),0) known_revenue,
              coalesce(sum(case when ${COST_KNOWN} then i.quantity * i.unit_cost end),0) known_cost
       from sale_items i join sales s on s.id = i.sale_id left join products p on p.id = i.product_id
       where ${saleWhere(p, range, ctx)}${itemWhere(p, ctx)}
       group by coalesce(p.name, i.item_name, 'Item') order by 3 desc limit 8`,
      p,
    )
  }

  const categoryRows = async () => {
    if (!scope.sales) return []
    const p = new Params()
    return rows<{ name: string; v: string }>(
      `select coalesce(c.name, 'Uncategorised') name, sum(${NET_LINE}) v
       from sale_items i join sales s on s.id = i.sale_id
       left join products p on p.id = i.product_id left join categories c on c.id = p.category_id
       where ${saleWhere(p, range, ctx)}${itemWhere(p, ctx)} group by 1 order by 2 desc limit 8`,
      p,
    )
  }

  const customerRows = async () => {
    if (!scope.sales) return []
    const p = new Params()
    return rows<{ id: number | null; name: string; cnt: number; total: string; due: string }>(
      `select s.customer_id id, coalesce(cu.name, 'Walk-in customer') name, count(*)::int cnt,
              sum(s.total) total, sum(greatest(s.total - coalesce(s.paid,0), 0)) due
       from sales s left join customers cu on cu.id = s.customer_id
       where ${saleWhere(p, range, ctx)} group by s.customer_id, cu.name order by sum(s.total) desc limit 8`,
      p,
    )
  }

  const personRows = async () => {
    if (!scope.sales || scope.ownOnly) return []
    const p = new Params()
    return rows<{ id: string; name: string; cnt: number; total: string }>(
      `select coalesce(s.created_by,'unknown') id, coalesce(u.name, u.email, 'Unknown user') name, count(*)::int cnt, sum(s.total) total
       from sales s left join "user" u on u.id = s.created_by
       where ${saleWhere(p, range, ctx)} group by s.created_by, u.name, u.email order by sum(s.total) desc limit 8`,
      p,
    )
  }

  const supplierRows = async () => {
    if (!scope.purchases) return []
    const p = new Params()
    return rows<{ id: number | null; name: string; cnt: number; total: string; due: string }>(
      `select pu.supplier_id id, coalesce(su.name, 'No supplier') name, count(*)::int cnt,
              sum(pu.total) total, sum(greatest(pu.total - coalesce(pu.paid,0), 0)) due
       from purchases pu left join suppliers su on su.id = pu.supplier_id
       where ${purchaseWhere(p, range, ctx)} group by pu.supplier_id, su.name order by sum(pu.total) desc limit 8`,
      p,
    )
  }

  const paidSplit = async () => {
    if (!scope.sales) return null
    const p = new Params()
    const [row] = await rows<{ paid: string; due: string }>(
      `select coalesce(sum(least(coalesce(s.paid,0), s.total)),0) paid, coalesce(sum(greatest(s.total - coalesce(s.paid,0),0)),0) due
       from sales s where ${saleWhere(p, range, ctx)}`,
      p,
    )
    return row
  }

  const [methods, expenseCats, products, categories, customers, people, suppliers, split] = await Promise.all([
    methodSlices(),
    expenseSlices(),
    productRows(),
    categoryRows(),
    customerRows(),
    personRows(),
    supplierRows(),
    paidSplit(),
  ])

  return {
    paymentMethods: methods.map((row): Slice => ({ name: row.name, value: round2(num(row.v)) })),
    expenseCategories: expenseCats.map((row): Slice => ({ name: row.name, value: round2(num(row.v)) })),
    salesCategories: categories.map((row): Slice => ({ name: row.name, value: round2(num(row.v)) })),
    paidVsDue: split
      ? ([
          { name: 'Paid on invoice', value: round2(num(split.paid)) },
          { name: 'On credit (due)', value: round2(num(split.due)) },
        ] satisfies Slice[])
      : [],
    topProducts: products.map(
      (row): ProductRow => ({
        name: row.name,
        units: num(row.units),
        revenue: round2(num(row.revenue)),
        profit: ctx.scope.profit && num(row.known_revenue) > 0 ? round2(num(row.known_revenue) - num(row.known_cost)) : null,
      }),
    ),
    topCustomers: customers.map(
      (row): PartyRow => ({ id: row.id, name: row.name, invoices: row.cnt, total: round2(num(row.total)), due: round2(num(row.due)) }),
    ),
    salespersons: people.map((row): PersonRow => ({ id: row.id, name: row.name, invoices: row.cnt, total: round2(num(row.total)) })),
    topSuppliers: suppliers.map(
      (row): PartyRow => ({ id: row.id, name: row.name, invoices: row.cnt, total: round2(num(row.total)), due: round2(num(row.due)) }),
    ),
  }
}

async function aging(kind: 'sales' | 'purchases', ctx: Context) {
  const p = new Params()
  const isSales = kind === 'sales'
  const table = isSales ? 'sales' : 'purchases'
  const dateColumn = isSales ? 'sale_date' : 'purchase_date'
  const partyColumn = isSales ? 'customer_id' : 'supplier_id'
  const filterId = isSales ? ctx.filters.customer : ctx.filters.supplier
  const parts = [`t.status = 'completed'`, `t.total - coalesce(t.paid,0) > 0.005`]
  if (filterId) parts.push(`t.${partyColumn} = ${p.add(filterId)}`)
  if (isSales && ctx.salesperson) parts.push(`t.created_by = ${p.add(ctx.salesperson)}`)
  const todayParam = p.add(ctx.today)

  const bucketRows = await rows<{ b: string; amount: string; cnt: number; unpaid: number; partial: number }>(
    `select case when ${todayParam}::date - t.${dateColumn} <= 30 then '0-30'
                 when ${todayParam}::date - t.${dateColumn} <= 60 then '31-60'
                 when ${todayParam}::date - t.${dateColumn} <= 90 then '61-90'
                 else '90+' end b,
            sum(t.total - coalesce(t.paid,0)) amount, count(*)::int cnt,
            (count(*) filter (where coalesce(t.paid,0) <= 0.005))::int unpaid,
            (count(*) filter (where coalesce(t.paid,0) > 0.005))::int partial
     from ${table} t where ${parts.join(' and ')} group by 1`,
    p,
  )

  const q = new Params()
  const partyParts = [`t.status = 'completed'`, `t.total - coalesce(t.paid,0) > 0.005`]
  if (filterId) partyParts.push(`t.${partyColumn} = ${q.add(filterId)}`)
  if (isSales && ctx.salesperson) partyParts.push(`t.created_by = ${q.add(ctx.salesperson)}`)
  const partyTable = isSales ? 'customers' : 'suppliers'
  const partyRows = await rows<{ id: number | null; name: string; cnt: number; due: string }>(
    `select t.${partyColumn} id, coalesce(x.name, '${isSales ? 'Walk-in customer' : 'No supplier'}') name, count(*)::int cnt,
            sum(t.total - coalesce(t.paid,0)) due
     from ${table} t left join ${partyTable} x on x.id = t.${partyColumn}
     where ${partyParts.join(' and ')} group by t.${partyColumn}, x.name order by sum(t.total - coalesce(t.paid,0)) desc limit 8`,
    q,
  )

  const labels = ['0-30', '31-60', '61-90', '90+']
  const buckets: AgingBucket[] = labels.map((label) => {
    const match = bucketRows.find((row) => row.b === label)
    return { label: `${label} days`, amount: round2(num(match?.amount)), count: num(match?.cnt) }
  })
  const parties: PartyRow[] = partyRows.map((row) => ({
    id: row.id,
    name: row.name,
    invoices: row.cnt,
    total: round2(num(row.due)),
    due: round2(num(row.due)),
  }))
  return {
    buckets,
    parties,
    total: round2(buckets.reduce((sum, bucket) => sum + bucket.amount, 0)),
    unpaidCount: bucketRows.reduce((sum, row) => sum + num(row.unpaid), 0),
    partialCount: bucketRows.reduce((sum, row) => sum + num(row.partial), 0),
  }
}

async function recents(range: DateRange, ctx: Context) {
  const { scope, filters } = ctx

  const sales = async () => {
    if (!scope.sales) return []
    const p = new Params()
    return rows<{ id: number; invoice_no: string; customer: string; sale_date: string; total: string; paid: string; status: string }>(
      `select s.id, s.invoice_no, coalesce(cu.name,'Walk-in customer') customer, to_char(s.sale_date,'YYYY-MM-DD') sale_date,
              s.total, s.paid, s.status
       from sales s left join customers cu on cu.id = s.customer_id
       where ${saleWhere(p, range, ctx)} order by s.sale_date desc, s.id desc limit 8`,
      p,
    )
  }

  const payments = async () => {
    if (!scope.sales && !scope.purchases) return []
    const p = new Params()
    const parts = [`pay.payment_date between ${p.add(range.from)} and ${p.add(range.to)}`]
    if (!scope.purchases) parts.push(`pay.party_type = 'customer'`)
    if (!scope.sales) parts.push(`pay.party_type = 'supplier'`)
    if (filters.method) parts.push(`pay.method = ${p.add(filters.method)}`)
    if (ctx.salesperson) parts.push(`pay.created_by = ${p.add(ctx.salesperson)}`)
    return rows<{ id: number; party_type: string; name: string | null; method: string; payment_date: string; amount: string }>(
      `select pay.id, pay.party_type, coalesce(cu.name, su.name) name, pay.method, to_char(pay.payment_date,'YYYY-MM-DD') payment_date, pay.amount
       from payments pay left join customers cu on cu.id = pay.customer_id left join suppliers su on su.id = pay.supplier_id
       where ${parts.join(' and ')} order by pay.payment_date desc, pay.id desc limit 6`,
      p,
    )
  }

  const expenses = async () => {
    if (!scope.expenses) return []
    const p = new Params()
    const parts = [`e.expense_date between ${p.add(range.from)} and ${p.add(range.to)}`]
    if (filters.method) parts.push(`e.payment_method = ${p.add(filters.method)}`)
    return rows<{ id: number; category: string | null; description: string | null; expense_date: string; amount: string }>(
      `select e.id, e.category, e.description, to_char(e.expense_date,'YYYY-MM-DD') expense_date, e.amount
       from expenses e where ${parts.join(' and ')} order by e.expense_date desc, e.id desc limit 6`,
      p,
    )
  }

  const [saleRows, paymentRows, expenseRows] = await Promise.all([sales(), payments(), expenses()])
  return {
    sales: saleRows.map(
      (row): RecentSale => ({
        id: row.id,
        invoiceNo: row.invoice_no,
        customer: row.customer,
        date: row.sale_date,
        total: num(row.total),
        paid: num(row.paid),
        status: row.status,
      }),
    ),
    payments: paymentRows.map(
      (row): RecentMoney => ({
        id: row.id,
        label: row.name ?? (row.party_type === 'customer' ? 'Customer receipt' : 'Supplier payment'),
        detail: `${row.party_type === 'customer' ? 'Received' : 'Paid'} by ${row.method}`,
        date: row.payment_date,
        amount: num(row.amount),
      }),
    ),
    expenses: expenseRows.map(
      (row): RecentMoney => ({
        id: row.id,
        label: row.category || 'Expense',
        detail: row.description ?? '',
        date: row.expense_date,
        amount: num(row.amount),
      }),
    ),
  }
}

async function inventory() {
  const [stock] = await pool
    .query(
      `select count(*)::int products,
              coalesce(sum(case when stock > 0 then stock * coalesce(purchase_price,0) else 0 end),0) cost_value,
              coalesce(sum(case when stock > 0 then stock * coalesce(selling_price,0) else 0 end),0) retail_value,
              count(*) filter (where coalesce(stock,0) <= 0)::int out_of_stock,
              count(*) filter (where coalesce(min_stock,0) > 0 and stock <= min_stock and stock > 0)::int low_stock
       from products where coalesce(archived,false) = false`,
    )
    .then((result) => result.rows)
  const lowList = await pool
    .query(
      `select id, name, stock, min_stock, unit from products
       where coalesce(archived,false) = false and (coalesce(stock,0) <= 0 or (coalesce(min_stock,0) > 0 and stock <= min_stock))
       order by stock asc, name asc limit 8`,
    )
    .then((result) => result.rows)
  return {
    products: num(stock?.products),
    costValue: round2(num(stock?.cost_value)),
    retailValue: round2(num(stock?.retail_value)),
    outOfStock: num(stock?.out_of_stock),
    lowStock: num(stock?.low_stock),
    lowList: lowList.map(
      (row): LowStockRow => ({
        id: row.id,
        name: row.name,
        stock: num(row.stock),
        minStock: num(row.min_stock),
        unit: row.unit ?? '',
      }),
    ),
  }
}

async function cashAccounts() {
  const result = await pool.query(
    `select a.id, a.name,
            coalesce(sum(case when e.entry_type = 'withdrawal' then -e.amount else e.amount end),0) balance
     from cash_accounts a left join ledger_entries e on e.account_id = a.id
     group by a.id, a.name order by a.id`,
  )
  const accounts = result.rows.map((row): CashAccountRow => ({ id: row.id, name: row.name, balance: round2(num(row.balance)) }))
  return { accounts, total: round2(accounts.reduce((sum, account) => sum + account.balance, 0)) }
}

async function recentActivity() {
  const result = await pool.query(
    `select id, user_name, action, details, to_char(created_at,'YYYY-MM-DD HH24:MI') at
     from activity_logs order by id desc limit 8`,
  )
  return result.rows.map(
    (row): ActivityRow => ({
      id: row.id,
      userName: row.user_name ?? 'System',
      action: row.action ?? '',
      details: row.details ?? '',
      at: row.at ?? '',
    }),
  )
}

export type FilterOptions = {
  customers: { id: number; name: string }[]
  suppliers: { id: number; name: string }[]
  products: { id: number; name: string }[]
  categories: { id: number; name: string }[]
  brands: string[]
  methods: string[]
  salespeople: { id: string; name: string }[]
}

export async function loadFilterOptions(scope: Scope): Promise<FilterOptions> {
  const [customers, suppliers, products, categories, brands, salespeople] = await Promise.all([
    scope.customers ? pool.query(`select id, name from customers order by name limit 500`) : null,
    scope.suppliers ? pool.query(`select id, name from suppliers order by name limit 500`) : null,
    scope.products
      ? pool.query(`select id, name from products where coalesce(archived,false) = false order by name limit 500`)
      : null,
    scope.products ? pool.query(`select id, name from categories order by name`) : null,
    scope.products
      ? pool.query(`select distinct brand from products where coalesce(brand,'') <> '' order by brand limit 200`)
      : null,
    scope.ownOnly ? null : pool.query(`select id, coalesce(name, email) name from "user" where coalesce(suspended,false) = false order by 2`),
  ])
  return {
    customers: customers?.rows ?? [],
    suppliers: suppliers?.rows ?? [],
    products: products?.rows ?? [],
    categories: categories?.rows ?? [],
    brands: (brands?.rows ?? []).map((row) => row.brand as string),
    methods: ['cash', 'card', 'bank_transfer', 'mobile_money'],
    salespeople: salespeople?.rows ?? [],
  }
}

export type DashboardData = {
  range: DateRange
  comparison: DateRange | null
  scope: Scope
  current: Summary
  previous: Summary | null
  series: SeriesPoint[]
  seriesGranularity: 'day' | 'month'
  monthly: MonthlyPoint[]
  monthlyYear: number
  breakdowns: Awaited<ReturnType<typeof breakdowns>>
  receivables: Awaited<ReturnType<typeof aging>> | null
  payables: Awaited<ReturnType<typeof aging>> | null
  recent: Awaited<ReturnType<typeof recents>>
  inventory: Awaited<ReturnType<typeof inventory>> | null
  cash: Awaited<ReturnType<typeof cashAccounts>> | null
  activity: ActivityRow[]
  alerts: Alert[]
}

export async function loadDashboard(input: {
  access: Access
  filters: DashboardFilters
  range: DateRange
  comparison: DateRange | null
  today: string
}): Promise<DashboardData> {
  const scope = buildScope(input.access)
  const ctx: Context = {
    filters: input.filters,
    scope,
    salesperson: scope.ownOnly ?? input.filters.salesperson,
    today: input.today,
  }
  const year = Number(input.range.to.slice(0, 4))

  const [current, previous, series, monthly, parts, receivables, payables, recent, stock, cash, activity] =
    await Promise.all([
      summarize(input.range, ctx),
      input.comparison ? summarize(input.comparison, ctx) : null,
      buildSeries(input.range, input.comparison, ctx),
      buildMonthly(year, ctx),
      breakdowns(input.range, ctx),
      scope.sales ? aging('sales', ctx) : null,
      scope.purchases ? aging('purchases', ctx) : null,
      recents(input.range, ctx),
      scope.products ? inventory() : null,
      scope.cash ? cashAccounts() : null,
      scope.activity ? recentActivity() : [],
    ])

  const alerts = buildAlerts({ current, stock, cash, receivables, payables, scope })

  return {
    range: input.range,
    comparison: input.comparison,
    scope,
    current,
    previous,
    series,
    seriesGranularity: spanDays(input.range) > 92 ? 'month' : 'day',
    monthly,
    monthlyYear: year,
    breakdowns: parts,
    receivables,
    payables,
    recent,
    inventory: stock,
    cash,
    activity,
    alerts,
  }
}

function buildAlerts(input: {
  current: Summary
  stock: Awaited<ReturnType<typeof inventory>> | null
  cash: Awaited<ReturnType<typeof cashAccounts>> | null
  receivables: Awaited<ReturnType<typeof aging>> | null
  payables: Awaited<ReturnType<typeof aging>> | null
  scope: Scope
}) {
  const alerts: Alert[] = []
  const { current, stock, cash, receivables, payables, scope } = input

  if (stock && stock.outOfStock > 0) {
    alerts.push({
      id: 'out-of-stock',
      level: 'critical',
      title: `${stock.outOfStock} product${stock.outOfStock === 1 ? '' : 's'} out of stock`,
      detail: 'These items cannot be sold until they are restocked.',
      href: '/products',
    })
  }
  if (stock && stock.lowStock > 0) {
    alerts.push({
      id: 'low-stock',
      level: 'warning',
      title: `${stock.lowStock} product${stock.lowStock === 1 ? '' : 's'} at or below minimum stock`,
      detail: 'Reorder before they run out.',
      href: '/products',
    })
  }
  const lateReceivables = receivables ? receivables.buckets.slice(1).reduce((sum, bucket) => sum + bucket.amount, 0) : 0
  if (lateReceivables > 0) {
    alerts.push({
      id: 'late-receivables',
      level: 'warning',
      title: 'Customer invoices unpaid for over 30 days',
      detail: 'Follow up on invoices older than 30 days.',
      href: '/sales',
    })
  }
  const latePayables = payables ? payables.buckets.slice(1).reduce((sum, bucket) => sum + bucket.amount, 0) : 0
  if (latePayables > 0) {
    alerts.push({
      id: 'late-payables',
      level: 'warning',
      title: 'Supplier bills unpaid for over 30 days',
      detail: 'Schedule payment for bills older than 30 days.',
      href: '/purchases',
    })
  }
  const negativeAccounts = cash?.accounts.filter((account) => account.balance < 0) ?? []
  if (negativeAccounts.length > 0) {
    alerts.push({
      id: 'negative-cash',
      level: 'critical',
      title: `Negative balance in ${negativeAccounts.map((account) => account.name).join(', ')}`,
      detail: 'Review withdrawals and missing deposits on the Cash page.',
      href: '/cash',
    })
  }
  if (scope.profit && current.operatingProfit < 0) {
    alerts.push({
      id: 'loss',
      level: 'warning',
      title: 'Expenses exceed gross profit in this period',
      detail: 'Operating profit is negative for the selected range.',
      href: '/reports',
    })
  }
  if (scope.profit && current.costCoverage !== null && current.costCoverage < 0.999) {
    alerts.push({
      id: 'missing-cost',
      level: 'info',
      title: 'Some items sold have no cost price',
      detail: `Profit uses only the ${Math.round(current.costCoverage * 100)}% of sales with a known cost. Set purchase prices on products for full accuracy.`,
      href: '/products',
    })
  }
  if (current.cancelledCount > 0) {
    alerts.push({
      id: 'cancelled',
      level: 'info',
      title: `${current.cancelledCount} cancelled sale${current.cancelledCount === 1 ? '' : 's'} in this period`,
      detail: 'Cancelled invoices are excluded from the figures above.',
      href: '/sales',
    })
  }
  return alerts
}
