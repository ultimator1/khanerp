import {
  boolean,
  date,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'

const money = (name: string) => numeric(name, { mode: 'number' })

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name'),
  email: text('email'),
  emailVerified: boolean('emailVerified'),
  image: text('image'),
  role: text('role'),
  permissions: text('permissions'),
  suspended: boolean('suspended'),
  createdAt: timestamp('createdAt'),
  updatedAt: timestamp('updatedAt'),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  token: text('token').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  createdAt: timestamp('createdAt'),
  updatedAt: timestamp('updatedAt'),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  password: text('password'),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  createdAt: timestamp('createdAt'),
  updatedAt: timestamp('updatedAt'),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt'),
  updatedAt: timestamp('updatedAt'),
})

export const businessSettings = pgTable('business_settings', {
  id: integer('id').primaryKey(),
  name: text('name'),
  email: text('email'),
  phone: text('phone'),
  address: text('address'),
  currency: text('currency'),
  invoicePrefix: text('invoice_prefix'),
  vatPercent: money('vat_percent'),
  updatedAt: timestamp('updated_at'),
  website: text('website'),
  registrationInfo: text('registration_info'),
  taxInfo: text('tax_info'),
  description: text('description'),
  invoiceFooter: text('invoice_footer'),
  documentHeader: text('document_header'),
  logoSource: text('logo_source'),
  logoUrl: text('logo_url'),
  logoBlobPath: text('logo_blob_path'),
  logoContentType: text('logo_content_type'),
  logoPublic: boolean('logo_public'),
  logoSurfaces: text('logo_surfaces'),
  logoVersion: integer('logo_version'),
  logoUpdatedAt: timestamp('logo_updated_at'),
})

export const logoHistory = pgTable('logo_history', {
  id: serial('id').primaryKey(),
  action: text('action').notNull(),
  source: text('source'),
  reference: text('reference'),
  userId: text('user_id'),
  userName: text('user_name'),
  createdAt: timestamp('created_at').defaultNow(),
})

export const dashboardLayouts = pgTable('dashboard_layouts', {
  userId: text('user_id').primaryKey(),
  hiddenSections: text('hidden_sections'),
  updatedAt: timestamp('updated_at').defaultNow(),
})

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
})

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  sku: text('sku'),
  brand: text('brand'),
  description: text('description'),
  unit: text('unit'),
  categoryId: integer('category_id'),
  purchasePrice: money('purchase_price'),
  sellingPrice: money('selling_price'),
  wholesalePrice: money('wholesale_price'),
  stock: money('stock'),
  minStock: money('min_stock'),
  archived: boolean('archived'),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
})

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  businessName: text('business_name'),
  email: text('email'),
  phone: text('phone'),
  address: text('address'),
  notes: text('notes'),
  openingBalance: money('opening_balance'),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
})

export const suppliers = pgTable('suppliers', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  companyName: text('company_name'),
  contactPerson: text('contact_person'),
  email: text('email'),
  phone: text('phone'),
  address: text('address'),
  notes: text('notes'),
  openingBalance: money('opening_balance'),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
})

export const sales = pgTable('sales', {
  id: serial('id').primaryKey(),
  invoiceNo: text('invoice_no'),
  customerId: integer('customer_id'),
  saleDate: date('sale_date'),
  status: text('status'),
  subtotal: money('subtotal'),
  discount: money('discount'),
  taxPercent: money('tax_percent'),
  tax: money('tax'),
  extraCharge: money('extra_charge'),
  total: money('total'),
  paid: money('paid'),
  notes: text('notes'),
  idempotencyKey: text('idempotency_key'),
  createdBy: text('created_by'),
  cancelledBy: text('cancelled_by'),
  cancelledAt: timestamp('cancelled_at'),
  createdAt: timestamp('created_at'),
})

export const saleItems = pgTable('sale_items', {
  id: serial('id').primaryKey(),
  saleId: integer('sale_id').notNull(),
  productId: integer('product_id'),
  itemName: text('item_name'),
  quantity: money('quantity'),
  unitPrice: money('unit_price'),
  unitCost: money('unit_cost'),
  lineTotal: money('line_total'),
})

export const purchases = pgTable('purchases', {
  id: serial('id').primaryKey(),
  purchaseNo: text('purchase_no'),
  supplierId: integer('supplier_id'),
  purchaseDate: date('purchase_date'),
  status: text('status'),
  subtotal: money('subtotal'),
  discount: money('discount'),
  extraCost: money('extra_cost'),
  total: money('total'),
  paid: money('paid'),
  notes: text('notes'),
  idempotencyKey: text('idempotency_key'),
  createdBy: text('created_by'),
  cancelledBy: text('cancelled_by'),
  cancelledAt: timestamp('cancelled_at'),
  createdAt: timestamp('created_at'),
})

export const purchaseItems = pgTable('purchase_items', {
  id: serial('id').primaryKey(),
  purchaseId: integer('purchase_id').notNull(),
  productId: integer('product_id'),
  quantity: money('quantity'),
  unitCost: money('unit_cost'),
  lineTotal: money('line_total'),
})

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  partyType: text('party_type'),
  customerId: integer('customer_id'),
  supplierId: integer('supplier_id'),
  saleId: integer('sale_id'),
  purchaseId: integer('purchase_id'),
  amount: money('amount'),
  method: text('method'),
  paymentDate: date('payment_date'),
  note: text('note'),
  idempotencyKey: text('idempotency_key'),
  createdBy: text('created_by'),
  createdAt: timestamp('created_at'),
})

export const inventoryTransactions = pgTable('inventory_transactions', {
  id: serial('id').primaryKey(),
  productId: integer('product_id').notNull(),
  type: text('type'),
  quantity: money('quantity'),
  previousStock: money('previous_stock'),
  newStock: money('new_stock'),
  referenceType: text('reference_type'),
  referenceId: text('reference_id'),
  notes: text('notes'),
  userId: text('user_id'),
  createdAt: timestamp('created_at'),
})

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  expenseDate: date('expense_date'),
  category: text('category'),
  description: text('description'),
  amount: money('amount'),
  paymentMethod: text('payment_method'),
  createdBy: text('created_by'),
  createdAt: timestamp('created_at'),
})

export const cashAccounts = pgTable('cash_accounts', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
})

export const ledgerEntries = pgTable('ledger_entries', {
  id: serial('id').primaryKey(),
  accountId: integer('account_id').notNull(),
  entryDate: date('entry_date').notNull(),
  entryType: text('entry_type').notNull(),
  amount: money('amount').notNull(),
  description: text('description'),
  referenceType: text('reference_type'),
  referenceId: text('reference_id'),
  createdBy: text('created_by'),
  createdAt: timestamp('created_at').defaultNow(),
})

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  userId: text('user_id'),
  userName: text('user_name'),
  action: text('action'),
  recordId: text('record_id'),
  details: text('details'),
  createdAt: timestamp('created_at'),
})

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  body: text('body'),
  actionType: text('action_type'),
  recordType: text('record_type'),
  recordId: text('record_id'),
  href: text('href'),
  severity: text('severity').notNull(),
  actorId: text('actor_id'),
  actorName: text('actor_name'),
  audience: text('audience').notNull(),
  dedupeKey: text('dedupe_key'),
  createdAt: timestamp('created_at').notNull(),
})

export const notificationStates = pgTable('notification_states', {
  userId: text('user_id').notNull(),
  notificationId: integer('notification_id').notNull(),
  readAt: timestamp('read_at'),
  archivedAt: timestamp('archived_at'),
})

export const notificationPreferences = pgTable('notification_preferences', {
  userId: text('user_id').primaryKey(),
  soundEnabled: boolean('sound_enabled').notNull(),
  volume: integer('volume').notNull(),
  soundChoice: text('sound_choice').notNull(),
  toastEnabled: boolean('toast_enabled').notNull(),
  mutedCategories: text('muted_categories').notNull(),
  updatedAt: timestamp('updated_at').notNull(),
})

export const assistanceRequests = pgTable('assistance_requests', {
  id: serial('id').primaryKey(),
  requestNo: text('request_no').notNull(),
  email: text('email').notNull(),
  requestType: text('request_type').notNull(),
  message: text('message'),
  status: text('status').notNull(),
  resolutionNote: text('resolution_note'),
  handledBy: text('handled_by'),
  handledAt: timestamp('handled_at'),
  createdAt: timestamp('created_at').notNull(),
})

export const assistanceRequestEvents = pgTable('assistance_request_events', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id').notNull(),
  action: text('action').notNull(),
  note: text('note'),
  actorId: text('actor_id'),
  actorName: text('actor_name'),
  createdAt: timestamp('created_at').notNull(),
})

export const auditEvents = pgTable('audit_events', {
  id: serial('id').primaryKey(),
  event: text('event').notNull(),
  module: text('module'),
  severity: text('severity').notNull(),
  actorId: text('actor_id'),
  actorName: text('actor_name'),
  subject: text('subject'),
  details: text('details'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').notNull(),
})
