import { getAccess } from '@/lib/access'
import {
  getPreferences,
  latestNotificationId,
  notificationsAfter,
  unreadCount,
} from '@/lib/notifications'

// after=-1 only reports the current high-water mark so a freshly opened page never replays old events.
export async function GET(request: Request) {
  const access = await getAccess()
  if (!access) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const after = Number(new URL(request.url).searchParams.get('after') ?? '-1')
  const [unread, preferences] = await Promise.all([unreadCount(access), getPreferences(access.id)])

  if (!Number.isFinite(after) || after < 0) {
    return Response.json({ items: [], unread, lastId: await latestNotificationId(access), preferences })
  }

  const items = await notificationsAfter(access, Math.floor(after))
  const lastId = items.length > 0 ? items[items.length - 1].id : Math.floor(after)
  return Response.json({ items, unread, lastId, preferences })
}
