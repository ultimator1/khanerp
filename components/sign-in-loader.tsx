import { auth } from '@/lib/auth'
import { AuthForm } from '@/components/auth-form'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function SignInPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (session?.user) redirect('/')

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4">
      <header className="text-center">
        <h1 className="text-2xl font-semibold text-balance">
          M/S Khan Machinery &amp; Equipment Service
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to the ERP</p>
      </header>
      <AuthForm />
    </main>
  )
}
