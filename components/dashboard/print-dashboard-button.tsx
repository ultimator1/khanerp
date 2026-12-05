'use client'

export function PrintDashboardButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="bg-primary text-primary-foreground rounded-md px-3 py-1.5 text-sm font-medium"
    >
      Print or save as PDF
    </button>
  )
}
