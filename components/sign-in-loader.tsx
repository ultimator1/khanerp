import { AuthForm } from '@/components/auth-form'
import { CompanyLogo } from '@/components/company-logo'
import { getAccess } from '@/lib/access'
import { getBranding } from '@/lib/branding'
import { redirect } from 'next/navigation'

export async function SignInLoader() {
  const access = await getAccess()
  if (access) redirect('/')
  const branding = await getBranding()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4">
      <header className="flex flex-col items-center gap-3 text-center">
        {branding.surfaces.includes('login') ? (
          <CompanyLogo name={branding.name} url={branding.logoUrl} version={branding.logoVersion} size="lg" />
        ) : null}
        <h1 className="text-2xl font-semibold text-balance">M/S Khan Machinery &amp; Equipment Service</h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to the ERP</p>
      </header>
      <AuthForm />
    </main>
  )
}
