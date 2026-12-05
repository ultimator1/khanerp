import { AuthForm } from '@/components/auth-form'
import { getAccess } from '@/lib/access'
import { redirect } from 'next/navigation'

export async function SignInLoader() {
  const access = await getAccess()
  if (access) redirect('/')

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4">
      <header className="text-center">
        <h1 className="text-2xl font-semibold text-balance">M/S Khan Machinery &amp; Equipment Service</h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to the ERP</p>
      </header>
      <AuthForm />
    </main>
  )
}
