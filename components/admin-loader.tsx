import { NoAccess } from '@/components/no-access'
import { getAccess } from '@/lib/access'
import { pool } from '@/lib/db'
import Link from 'next/link'
import { redirect } from 'next/navigation'

type Params = Record<string, string | string[] | undefined>

const PAGE_SIZE = 50

const FIELD =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary'

const SEVERITY_TEXT: Record<string, string> = {
  info: 'text-muted-foreground',
  warning: 'text-chart-amber',
  critical: 'text-danger',
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function formatWhen(value: Date) {
  return value.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Dhaka',
  })
}

type AuditRow = {
  id: number
  event: string
  module: string | null
  severity: string
  actor_name: string | null
  subject: string | null
  details: string | null
  created_at: Date
}

export async function AdminLoader({ searchParams }: { searchParams: Promise<Params> }) {
  const access = await getAccess()
  if (!access) redirect('/sign-in')
  if (access.role !== 'owner') return <NoAccess />

  const params = await searchParams
  const moduleFilter = first(params.module)?.trim() || ''
  const severity = first(params.severity)?.trim() || ''
  const actor = first(params.actor)?.trim() || ''
  const q = first(params.q)?.trim() || ''
  const from = first(params.from) || ''
  const to = first(params.to) || ''
  const page = Math.max(1, Number(first(params.page)) || 1)

  const where: string[] = []
  const values: unknown[] = []
  const add = (clause: string, value: unknown) => {
    values.push(value)
    where.push(clause.replaceAll('?', `$${values.length}`))
  }
  if (moduleFilter) add('module = ?', moduleFilter)
  if (severity) add('severity = ?', severity)
  if (actor) add('actor_name ilike ?', `%${actor}%`)
  if (q) add("(event ilike ? or coalesce(details,'') ilike ? or coalesce(subject,'') ilike ?)", `%${q}%`)
  if (from) add('created_at >= ?::date', from)
  if (to) add("created_at < (?::date + interval '1 day')", to)
  const clause = where.length > 0 ? `where ${where.join(' and ')}` : ''

  const [rowsResult, totalResult, modulesResult, summaryResult] = await Promise.all([
    pool.query<AuditRow>(
      `select id, event, module, severity, actor_name, subject, details, created_at
       from audit_events ${clause}
       order by id desc limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`,
      values,
    ),
    pool.query<{ count: string }>(`select count(*)::text as count from audit_events ${clause}`, values),
    pool.query<{ module: string }>(`select distinct module from audit_events where module is not null order by module`),
    pool.query<{ users: string; suspended: string; day: string; risky: string }>(
      `select
         (select count(*) from "user")::text as users,
         (select count(*) from "user" where suspended = true)::text as suspended,
         (select count(*) from audit_events where created_at > now() - interval '24 hours')::text as day,
         (select count(*) from audit_events where severity in ('warning','critical') and created_at > now() - interval '7 days')::text as risky`,
    ),
  ])

  const total = Number(totalResult.rows[0]?.count ?? 0)
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const summary = summaryResult.rows[0]

  const pageHref = (target: number) => {
    const next = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      const single = first(value)
      if (single && key !== 'page') next.set(key, single)
    }
    next.set('page', String(target))
    return `/admin?${next.toString()}`
  }

  const cards = [
    { label: 'User accounts', value: summary?.users ?? '0' },
    { label: 'Suspended accounts', value: summary?.suspended ?? '0' },
    { label: 'Audit events, last 24 hours', value: summary?.day ?? '0' },
    { label: 'Warnings and critical, last 7 days', value: summary?.risky ?? '0' },
  ]

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl text-foreground text-balance">Super Admin</h1>
        <p className="text-sm text-muted-foreground">
          Security and audit overview. Audit events are append-only: they cannot be edited or deleted, even by the owner.
        </p>
      </header>

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="flex flex-col gap-1 rounded-md border border-border bg-surface p-4">
            <span className="text-2xl font-semibold text-foreground">{card.value}</span>
            <span className="text-xs text-muted-foreground">{card.label}</span>
          </div>
        ))}
      </section>

      <form method="get" className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
          Search
          <input name="q" defaultValue={q} placeholder="Event, details or record" className={FIELD} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Module
          <select name="module" defaultValue={moduleFilter} className={FIELD}>
            <option value="">All modules</option>
            {modulesResult.rows.map((row) => (
              <option key={row.module} value={row.module}>
                {row.module}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Severity
          <select name="severity" defaultValue={severity} className={FIELD}>
            <option value="">Any severity</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Performed by
          <input name="actor" defaultValue={actor} placeholder="User name" className={FIELD} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          From
          <input name="from" type="date" defaultValue={from} className={FIELD} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          To
          <input name="to" type="date" defaultValue={to} className={FIELD} />
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Apply filters
          </button>
          <Link href="/admin" className="rounded-md border border-border px-4 py-2 text-sm text-foreground">
            Reset
          </Link>
        </div>
      </form>

      <section aria-labelledby="audit-heading" className="flex flex-col gap-3">
        <h2 id="audit-heading" className="text-lg text-foreground">
          Audit log ({total})
        </h2>
        {rowsResult.rows.length === 0 ? (
          <p className="rounded-md border border-border bg-surface p-6 text-sm text-muted-foreground">
            No audit events match these filters.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">When (Dhaka)</th>
                  <th scope="col" className="px-3 py-2 font-medium">Event</th>
                  <th scope="col" className="px-3 py-2 font-medium">Module</th>
                  <th scope="col" className="px-3 py-2 font-medium">Severity</th>
                  <th scope="col" className="px-3 py-2 font-medium">By</th>
                  <th scope="col" className="px-3 py-2 font-medium">Record</th>
                  <th scope="col" className="px-3 py-2 font-medium">Details</th>
                </tr>
              </thead>
              <tbody>
                {rowsResult.rows.map((row) => (
                  <tr key={row.id} className="border-t border-border align-top text-foreground">
                    <td className="whitespace-nowrap px-3 py-2">{formatWhen(row.created_at)}</td>
                    <td className="px-3 py-2">{row.event}</td>
                    <td className="px-3 py-2">{row.module ?? ''}</td>
                    <td className={`px-3 py-2 font-medium capitalize ${SEVERITY_TEXT[row.severity] ?? ''}`}>{row.severity}</td>
                    <td className="px-3 py-2">{row.actor_name ?? ''}</td>
                    <td className="px-3 py-2">{row.subject ?? ''}</td>
                    <td className="px-3 py-2 text-muted-foreground">{row.details ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 ? (
          <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
            {page > 1 ? (
              <Link href={pageHref(page - 1)} className="rounded-md border border-border px-3 py-1.5 text-foreground">
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-muted-foreground">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={pageHref(page + 1)} className="rounded-md border border-border px-3 py-1.5 text-foreground">
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </section>
    </main>
  )
}
