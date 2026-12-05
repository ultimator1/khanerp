import { NoAccess } from '@/components/no-access'
import { can, getAccess } from '@/lib/access'
import { db } from '@/lib/db'
import { activityLogs } from '@/lib/db/schema'
import { desc } from 'drizzle-orm'
import { redirect } from 'next/navigation'

const PAGE_SIZE = 200

export async function ActivityLoader() {
  const access = await getAccess()
  if (!access) redirect('/sign-in')
  if (!can(access, 'activity.view')) return <NoAccess />

  const rows = await db.select().from(activityLogs).orderBy(desc(activityLogs.id)).limit(PAGE_SIZE)

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Activity log</h1>
        <p className="text-sm text-muted-foreground">The latest {PAGE_SIZE} actions taken by users.</p>
      </header>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">When</th>
                <th scope="col" className="px-3 py-2 font-medium">User</th>
                <th scope="col" className="px-3 py-2 font-medium">Action</th>
                <th scope="col" className="px-3 py-2 font-medium">Record</th>
                <th scope="col" className="px-3 py-2 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border text-foreground">
                  <td className="whitespace-nowrap px-3 py-2">
                    {row.createdAt ? new Date(row.createdAt).toISOString().slice(0, 16).replace('T', ' ') : ''}
                  </td>
                  <td className="px-3 py-2">{row.userName ?? ''}</td>
                  <td className="px-3 py-2">{row.action}</td>
                  <td className="px-3 py-2">{row.recordId ?? ''}</td>
                  <td className="px-3 py-2 text-muted-foreground">{row.details ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
