import Link from 'next/link'
import { redirect } from 'next/navigation'
import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'
import { headers } from 'next/headers'
import { asc, desc, sql } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { cashAccounts, ledgerEntries } from '@/lib/db/schema'
import { CashAccountForm } from '@/components/cash-account-form'
import { LedgerEntryForm } from '@/components/ledger-entry-form'
import { ENTRY_TYPE_LABELS, type EntryType } from '@/lib/cash-constants'
import { formatMoney } from '@/lib/format'

const RECENT_ENTRY_LIMIT = 100
const DHAKA_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' })

export async function CashLoader() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const access = await getAccess()
  if (!access || !can(access, 'cash.view')) return <NoAccess />

  const [accounts, balances, entries] = await Promise.all([
    db.select({ id: cashAccounts.id, name: cashAccounts.name }).from(cashAccounts).orderBy(asc(cashAccounts.name)),
    db
      .select({
        accountId: ledgerEntries.accountId,
        balance: sql<string>`coalesce(sum(case when ${ledgerEntries.entryType} = 'withdrawal' then -${ledgerEntries.amount} else ${ledgerEntries.amount} end), 0)`,
      })
      .from(ledgerEntries)
      .groupBy(ledgerEntries.accountId),
    db
      .select({
        id: ledgerEntries.id,
        accountId: ledgerEntries.accountId,
        entryDate: ledgerEntries.entryDate,
        entryType: ledgerEntries.entryType,
        amount: ledgerEntries.amount,
        description: ledgerEntries.description,
      })
      .from(ledgerEntries)
      .orderBy(desc(ledgerEntries.entryDate), desc(ledgerEntries.id))
      .limit(RECENT_ENTRY_LIMIT),
  ])

  const balanceByAccount = new Map(balances.map((row) => [row.accountId, Number(row.balance)]))
  const accountNameById = new Map(accounts.map((account) => [account.id, account.name]))
  const today = DHAKA_DATE.format(new Date())

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground text-balance">Cash accounts</h1>
          <p className="text-muted-foreground text-pretty">
            Record opening balances, deposits and withdrawals. Balances are calculated from the ledger.
          </p>
        </div>
        <Link href="/" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Back to dashboard
        </Link>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,20rem)_1fr]">
        <section aria-labelledby="cash-forms-heading" className="flex flex-col gap-6">
          <h2 id="cash-forms-heading" className="sr-only">
            Add cash records
          </h2>
          <CashAccountForm />
          {accounts.length > 0 ? (
            <LedgerEntryForm accounts={accounts} today={today} />
          ) : (
            <p className="rounded-lg border border-border bg-surface p-5 text-sm text-muted-foreground">
              Add a cash account before recording ledger entries.
            </p>
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="balances-heading" className="flex flex-col gap-3">
            <h2 id="balances-heading" className="text-lg font-semibold text-foreground">
              Account balances
            </h2>
            <div className="overflow-x-auto rounded-lg border border-border bg-surface">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Account
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Balance
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-4 py-6 text-center text-muted-foreground">
                        No cash accounts yet.
                      </td>
                    </tr>
                  ) : (
                    accounts.map((account) => (
                      <tr key={account.id} className="border-t border-border">
                        <td className="px-4 py-3 text-foreground">{account.name}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-foreground">
                          {formatMoney(balanceByAccount.get(account.id) ?? 0)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="ledger-heading" className="flex flex-col gap-3">
            <h2 id="ledger-heading" className="text-lg font-semibold text-foreground">
              Recent ledger entries
            </h2>
            <div className="overflow-x-auto rounded-lg border border-border bg-surface">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Account
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Type
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Description
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                        No ledger entries yet.
                      </td>
                    </tr>
                  ) : (
                    entries.map((entry) => {
                      const isWithdrawal = entry.entryType === 'withdrawal'
                      return (
                        <tr key={entry.id} className="border-t border-border">
                          <td className="px-4 py-3 tabular-nums text-foreground">{String(entry.entryDate)}</td>
                          <td className="px-4 py-3 text-foreground">{accountNameById.get(entry.accountId) ?? '-'}</td>
                          <td className="px-4 py-3 text-foreground">
                            {ENTRY_TYPE_LABELS[entry.entryType as EntryType] ?? entry.entryType}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{entry.description}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-foreground">
                            {isWithdrawal ? '-' : ''}
                            {formatMoney(Number(entry.amount))}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
