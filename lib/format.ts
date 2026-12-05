const moneyFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const compactFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

const quantityFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export function formatMoney(value: number | null | undefined) {
  return moneyFormatter.format(Number(value ?? 0))
}

export function formatCompact(value: number | null | undefined) {
  return compactFormatter.format(Number(value ?? 0))
}

export function formatQuantity(value: number | null | undefined) {
  return quantityFormatter.format(Number(value ?? 0))
}

export function formatPercent(value: number | null | undefined, digits = 0) {
  return `${(Number(value ?? 0) * 100).toFixed(digits)}%`
}
