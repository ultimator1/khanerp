export type OptionalNumber = { valid: boolean; value: number | null }

export function roundMoney(value: number) {
  return Math.round(value * 100) / 100
}

export function readText(formData: FormData, key: string, maxLength: number) {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

export function readOptionalText(formData: FormData, key: string, maxLength: number) {
  return readText(formData, key, maxLength) || null
}

export function readFormId(formData: FormData, key: string) {
  const id = Number(formData.get(key))
  return Number.isInteger(id) && id > 0 ? id : null
}

export function readOptionalNumber(formData: FormData, key: string): OptionalNumber {
  const raw = readText(formData, key, 20)
  if (!raw) return { valid: true, value: null }

  const value = Number(raw)
  if (!Number.isFinite(value) || value < 0) return { valid: false, value: null }
  return { valid: true, value: roundMoney(value) }
}
