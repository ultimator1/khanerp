export function NoAccess() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-2 p-6">
      <h1 className="text-2xl text-foreground text-balance">No access</h1>
      <p className="text-sm text-muted-foreground">
        Your account does not have permission to view this page. Ask an administrator to update your role.
      </p>
    </main>
  )
}
