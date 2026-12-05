import Link from 'next/link'
import type { ReactNode } from 'react'

export function Panel({
  title,
  description,
  href,
  hrefLabel = 'View all',
  children,
  className = '',
}: {
  title: string
  description?: string
  href?: string
  hrefLabel?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`bg-surface flex flex-col gap-4 rounded-xl border border-border p-5 ${className}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-balance">{title}</h2>
          {description ? <p className="text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
        </div>
        {href ? (
          <Link href={href} className="shrink-0 text-sm font-medium text-primary underline-offset-4 hover:underline">
            {hrefLabel}
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  )
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-muted px-3 py-4 text-sm leading-relaxed text-muted-foreground">{children}</p>
}

export function Delta({
  current,
  previous,
  lowerIsBetter = false,
}: {
  current: number
  previous: number | null | undefined
  lowerIsBetter?: boolean
}) {
  if (previous === null || previous === undefined) return null
  if (previous === 0 && current === 0) return <span className="text-sm text-muted-foreground">No change</span>
  if (previous === 0) return <span className="text-sm text-muted-foreground">New this period</span>

  const change = (current - previous) / Math.abs(previous)
  if (Math.abs(change) < 0.0005) return <span className="text-sm text-muted-foreground">No change</span>

  const up = change > 0
  const good = lowerIsBetter ? !up : up
  return (
    <span className={`text-sm font-medium ${good ? 'text-primary' : 'text-danger'}`}>
      {up ? '\u25B2' : '\u25BC'} {Math.abs(change * 100).toFixed(1)}%
    </span>
  )
}
