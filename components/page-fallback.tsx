export function PageFallback() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-6" aria-busy="true">
      <p role="status" className="text-sm text-muted-foreground">
        Loading...
      </p>
    </main>
  )
}
