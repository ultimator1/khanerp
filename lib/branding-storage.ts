import { LOGO_MAX_BYTES } from '@/lib/branding-shared'
import { del, put } from '@vercel/blob'
import { imageSize } from 'image-size'

const ALLOWED = {
  png: { contentType: 'image/png', extension: 'png' },
  jpg: { contentType: 'image/jpeg', extension: 'jpg' },
  webp: { contentType: 'image/webp', extension: 'webp' },
} as const

type StoredLogo = { ok: true; pathname: string; contentType: string } | { ok: false; error: string }

// The bytes are stored exactly as uploaded; the logo is never re-encoded or resized.
export async function storeLogoFile(file: File): Promise<StoredLogo> {
  if (file.size > LOGO_MAX_BYTES) {
    return { ok: false, error: 'The logo file is larger than 4 MB. Choose a smaller PNG, JPG or WebP.' }
  }

  const bytes = new Uint8Array(await file.arrayBuffer())

  let detected: string | undefined
  try {
    detected = imageSize(bytes).type
  } catch {
    return { ok: false, error: 'That file is not a readable image. Choose a PNG, JPG or WebP.' }
  }
  const kind = detected === 'jpeg' ? 'jpg' : detected
  if (kind !== 'png' && kind !== 'jpg' && kind !== 'webp') {
    return { ok: false, error: 'Only PNG, JPG and WebP logos can be uploaded.' }
  }

  const { contentType, extension } = ALLOWED[kind]
  const blob = await put(`branding/logo.${extension}`, Buffer.from(bytes), {
    access: 'private',
    addRandomSuffix: true,
    contentType,
  })
  return { ok: true, pathname: blob.pathname, contentType }
}

export async function deleteLogoBlob(pathname: string | null | undefined) {
  if (!pathname) return
  try {
    await del(pathname)
  } catch (error) {
    console.error('Could not delete the previous logo file', error)
  }
}
