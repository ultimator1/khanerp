import { db } from '@/lib/db'
import { activityLogs } from '@/lib/db/schema'

type ActivityInput = {
  userId: string
  userName: string | null
  action: string
  recordId?: string
  details?: string
}

export async function logActivity({ userId, userName, action, recordId, details }: ActivityInput) {
  await db.insert(activityLogs).values({
    userId,
    userName,
    action,
    recordId: recordId ?? null,
    details: details ?? null,
    createdAt: new Date(),
  })
}
