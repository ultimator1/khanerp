import type { ActionResult } from '@/app/actions/cash'

type FormMessageProps = {
  result: ActionResult | null
}

export function FormMessage({ result }: FormMessageProps) {
  if (!result) return null

  if (result.ok) {
    return (
      <p role="status" className="text-sm text-foreground">
        {result.message}
      </p>
    )
  }

  return (
    <p role="alert" className="text-sm text-danger">
      {result.error}
    </p>
  )
}
