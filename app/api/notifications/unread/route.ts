import { getAccess } from '@/lib/access'
import { unreadCount } from '@/lib/notifications'

export async function GET() {
  const access = await getAccess()
  if (!access) return Response.json({ unread: 0 }, { status: 401 })
  return Response.json({ unread: await unreadCount(access) })
}
