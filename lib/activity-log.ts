import { recordAudit } from '@/lib/audit'
import { db } from '@/lib/db'
import { activityLogs } from '@/lib/db/schema'
import { notifyFromActivity } from '@/lib/notifications'

type ActivityInput = {
  userId: string
  userName: string | null
  action: string
  recordId?: string
  details?: string
}

const AUDITED_PREFIXES = ['user.', 'settings.', 'branding.', 'stock.']

export async function logActivity({ userId, userName, action, recordId, details }: ActivityInput) {
  await db.insert(activityLogs).values({
    userId,
    userName,
    action,
    recordId: recordId ?? null,
    details: details ?? null,
    createdAt: new Date(),
  })

  // The business operation has already succeeded, so a notification or audit failure must never undo it.
  if (AUDITED_PREFIXES.some((prefix) => action.startsWith(prefix))) {
    await recordAudit({
      event: action,
      module: action.split('.')[0],
      severity: action === 'user.reset_password' ? 'warning' : 'info',
      actorId: userId,
      actorName: userName,
      subject: recordId,
      details,
    })
  }
  await notifyFromActivity({ userId, userName, action, recordId, details })
}
