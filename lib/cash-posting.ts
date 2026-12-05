import { db } from '@/lib/db'
import { cashAccounts, ledgerEntries } from '@/lib/db/schema'
import { asc } from 'drizzle-orm'

export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export const CASH_ACCOUNT_REQUIRED_MESSAGE =
  'Create a cash account on the Cash page before recording cash payments.'

export async function findCashAccountId(tx: DbTransaction): Promise<number | null> {
  const [account] = await tx
    .select({ id: cashAccounts.id })
    .from(cashAccounts)
    .orderBy(asc(cashAccounts.id))
    .limit(1)
  return account?.id ?? null
}

export type CashMovement = {
  accountId: number
  entryType: 'deposit' | 'withdrawal'
  amount: number
  description: string
  referenceType: 'sale' | 'purchase' | 'expense'
  referenceId: number
  createdBy: string
  entryDate: string
}

export async function recordCashMovement(tx: DbTransaction, movement: CashMovement) {
  await tx.insert(ledgerEntries).values({
    accountId: movement.accountId,
    entryDate: movement.entryDate,
    entryType: movement.entryType,
    amount: movement.amount,
    description: movement.description,
    referenceType: movement.referenceType,
    referenceId: String(movement.referenceId),
    createdBy: movement.createdBy,
    createdAt: new Date(),
  })
}
