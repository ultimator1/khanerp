'use client'

import { CompanyLogo } from '@/components/company-logo'
import { signOut } from '@/lib/auth-client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

type NavLinksProps = {
  links: { href: string; label: string }[]
  logo: { name: string; url: string | null; version: number } | null
  userName: string
  roleLabel: string
}

export function NavLinks({ links, logo, userName, roleLabel }: NavLinksProps) {
  const pathname = usePathname()
  const router = useRouter()

  async function handleSignOut() {
    await signOut()
    router.push('/sign-in')
    router.refresh()
  }

  return (
    <nav
      aria-label="Main"
      className="flex flex-wrap items-center gap-x-1 gap-y-2 border-b border-border bg-surface px-4 py-2 print:hidden"
    >
      {logo ? <CompanyLogo name={logo.name} url={logo.url} version={logo.version} size="sm" className="mr-2" /> : null}
      <ul className="flex flex-1 flex-wrap items-center gap-1">
        {links.map((link) => {
          const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href)
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={
                  active
                    ? 'rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground'
                    : 'rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground'
                }
              >
                {link.label}
              </Link>
            </li>
          )
        })}
      </ul>
      <div className="flex items-center gap-3 text-sm">
        <span className="text-muted-foreground">
          {userName} · {roleLabel}
        </span>
        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-md border border-border px-3 py-1.5 text-foreground"
        >
          Sign out
        </button>
      </div>
    </nav>
  )
}
