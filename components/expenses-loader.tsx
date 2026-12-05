import { ExpenseForm } from '@/components/expense-form'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { cashAccounts, expenses } from '@/lib/db/schema'
import { formatMoney } from '@/lib/format'
import { isPaymentMethod, PAYMENT_METHOD_LABELS } from '@/lib/payment-methods'
import { desc } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'

const EXPENSES_PAGE_SIZE = 100

export async function ExpensesLoader() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const access = await getAccess()
  if (!access || !can(access, 'expenses.view')) return <NoAccess />

  const [expenseRows, cashAccountRows] = await Promise.all([
    db
      .select({
        id: expenses.id,
        expenseDate: expenses.expenseDate,
        category: expenses.category,
        description: expenses.description,
        amount: expenses.amount,
        paymentMethod: expenses.paymentMethod,
      })
      .from(expenses)
      .orderBy(desc(expenses.id))
      .limit(EXPENSES_PAGE_SIZE),
    db.select({ id: cashAccounts.id }).from(cashAccounts).limit(1),
  ])

  const today = new Date().toISOString().slice(0, 10)
  const hasCashAccount = cashAccountRows.length > 0
  const total = expenseRows.reduce((sum, row) => sum + Number(row.amount ?? 0), 0)

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Expenses</h1>
        <p className="text-sm text-muted-foreground">
          Day-to-day business costs. Cash expenses are recorded as withdrawals from the cash ledger.
        </p>
      </header>

      <ExpenseForm today={today} hasCashAccount={hasCashAccount} />

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl text-foreground">Latest {expenseRows.length} expenses</h2>
          <p className="text-sm text-muted-foreground">Total {formatMoney(total)}</p>
        </div>
        {expenseRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No expenses yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {expenseRows.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4"
              >
                <div className="flex flex-col">
                  <span className="font-medium text-foreground">{row.category ?? 'Uncategorized'}</span>
                  <span className="text-sm text-muted-foreground">
                    {row.expenseDate ?? ''}
                    {row.description ? ` · ${row.description}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-muted-foreground">
                    {isPaymentMethod(row.paymentMethod) ? PAYMENT_METHOD_LABELS[row.paymentMethod] : 'Not recorded'}
                  </span>
                  <span className="font-medium text-foreground">{formatMoney(Number(row.amount ?? 0))}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
