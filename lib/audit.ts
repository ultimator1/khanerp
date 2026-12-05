import { db } from '@/lib/db'
import { auditEvents } from '@/lib/db/schema'

export type AuditInput = {
  event: string
  module?: string
  severity?: 'info' | 'warning' | 'critical'
  actorId?: string | null
  actorName?: string | null
  subject?: string | null
  details?: string | null
  ipAddress?: string | null
  userAgent?: string | null
}

// The audit_events table is append-only (a database trigger rejects UPDATE and DELETE), so
// deleting or archiving a notification never removes the underlying audit record.
export async function recordAudit(input: AuditInput) {
  try {
    await db.insert(auditEvents).values({
      event: input.event,
      module: input.module ?? null,
      severity: input.severity ?? 'info',
      actorId: input.actorId ?? null,
      actorName: input.actorName ?? null,
      subject: input.subject ?? null,
      details: input.details ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      createdAt: new Date(),
    })
  } catch (error) {
    console.error('audit write failed', error)
  }
}
