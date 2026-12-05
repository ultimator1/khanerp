'use client'

import { CompanyLogo } from '@/components/company-logo'
import { UnreadBadge } from '@/components/unread-badge'
import { signOut } from '@/lib/auth-client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

type NavLink = { href: string; label: string; badge?: boolean }

type NavLinksProps = {
  links: NavLink[]
  logo: { name: string; url: string | null; version: number } | null
  userName: string
  roleLabel: string
}

export function NavLinks({ links, logo, userName, roleLabel }: NavLinksProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  async function handleSignOut() {
    await signOut()
    setOpen(false)
    router.push('/sign-in')
    router.refresh()
  }

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  return (
    <nav aria-label="Main" className="border-b border-border bg-surface print:hidden">
      <div className="flex items-center gap-2 px-3 py-2 lg:hidden">
        {logo ? <CompanyLogo name={logo.name} url={logo.url} version={logo.version} size="sm" /> : null}
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{userName}</span>
        <Link
          href="/notifications"
          className="flex min-h-11 items-center rounded-md px-3 text-sm text-foreground"
          aria-label="Notifications"
        >
          Alerts
          <UnreadBadge />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className="min-h-11 rounded-md border border-border px-4 text-sm font-medium text-foreground"
        >
          Menu
        </button>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Main menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-foreground/50"
          />
          <div id="mobile-menu" className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-4 overflow-y-auto bg-background p-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-semibold text-foreground">{userName}</span>
                <span className="truncate text-xs text-muted-foreground">{roleLabel}</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-11 rounded-md border border-border px-3 text-sm text-foreground"
              >
                Close
              </button>
            </div>
            <ul className="flex flex-col gap-1">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive(link.href) ? 'page' : undefined}
                    className={`flex min-h-11 items-center rounded-md px-3 text-base ${
                      isActive(link.href)
                        ? 'bg-primary font-medium text-primary-foreground'
                        : 'text-foreground hover:bg-muted'
                    }`}
                  >
                    {link.label}
                    {link.badge ? <UnreadBadge /> : null}
                  </Link>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-auto min-h-11 rounded-md border border-border px-3 text-base text-foreground"
            >
              Sign out
            </button>
          </div>
        </div>
      ) : null}

      <div className="hidden flex-wrap items-center gap-x-1 gap-y-2 px-4 py-2 lg:flex">
        {logo ? <CompanyLogo name={logo.name} url={logo.url} version={logo.version} size="sm" className="mr-2" /> : null}
        <ul className="flex flex-1 flex-wrap items-center gap-1">
          {links.map((link) => {
            const active = isActive(link.href)
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground'
                      : 'inline-flex items-center rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground'
                  }
                >
                  {link.label}
                  {link.badge ? <UnreadBadge /> : null}
                </Link>
              </li>
            )
          })}
        </ul>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">
            {userName} · {roleLabel}
          </span>
          <button type="button" onClick={handleSignOut} className="rounded-md border border-border px-3 py-1.5 text-foreground">
            Sign out
          </button>
        </div>
      </div>
    </nav>
  )
}
