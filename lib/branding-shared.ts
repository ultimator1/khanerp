export const LOGO_SURFACES = [
  { key: 'dashboard', label: 'Dashboard header' },
  { key: 'nav', label: 'Navigation bar' },
  { key: 'documents', label: 'Invoices and printed documents' },
  { key: 'login', label: 'Sign-in page' },
] as const

export type LogoSurface = (typeof LOGO_SURFACES)[number]['key']

const SURFACE_KEYS: string[] = LOGO_SURFACES.map((surface) => surface.key)
export const DEFAULT_SURFACES: LogoSurface[] = ['dashboard', 'nav', 'documents', 'login']

export const LOGO_UPLOAD_PATH = '/branding/logo'
export const LOGO_MAX_BYTES = 4 * 1024 * 1024
export const LOGO_UPLOAD_ACCEPT = 'image/png,image/jpeg,image/webp'

export type LogoSource = 'upload' | 'url'

export type Branding = {
  name: string
  logoUrl: string | null
  logoSource: LogoSource | null
  logoPublic: boolean
  logoVersion: number
  surfaces: LogoSurface[]
  website: string
  registrationInfo: string
  taxInfo: string
  description: string
  invoiceFooter: string
  documentHeader: string
  email: string
  phone: string
  address: string
}

export function parseSurfaces(value: string | null | undefined): LogoSurface[] {
  if (value == null) return DEFAULT_SURFACES
  return value.split(',').filter((key): key is LogoSurface => SURFACE_KEYS.includes(key))
}

export function validateLogoUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const value = raw.trim()
  if (value.length > 2000) return { ok: false, error: 'The logo URL is too long.' }
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    return { ok: false, error: 'Enter a full logo URL starting with https://.' }
  }
  if (parsed.protocol !== 'https:') return { ok: false, error: 'The logo URL must start with https://.' }
  if (parsed.username || parsed.password) return { ok: false, error: 'The logo URL must not contain credentials.' }
  return { ok: true, url: parsed.toString() }
}

export function companyInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  if (words.length === 0) return 'K'
  const letters = words.slice(0, 2).map((word) => Array.from(word)[0] ?? '')
  return letters.join('').toUpperCase()
}
