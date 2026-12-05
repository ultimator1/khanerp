'use client'

import { companyInitials } from '@/lib/branding-shared'
import { useState } from 'react'

type CompanyLogoProps = {
  name: string
  url: string | null
  version?: number
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZES = {
  sm: 'size-11 text-xs',
  md: 'size-16 text-sm',
  lg: 'size-24 text-xl',
}

function withVersion(url: string, version: number) {
  if (url.startsWith('blob:') || url.startsWith('data:')) return url
  return `${url}${url.includes('?') ? '&' : '?'}v=${version}`
}

// The circle only frames the logo: the original image is shown whole (object-contain, slightly inset)
// so the excavator, name and tagline are never cut off, and the file itself is never modified.
export function CompanyLogo({ name, url, version = 0, size = 'md', className = '' }: CompanyLogoProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = url !== null && failedUrl !== url

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface font-semibold text-primary ${SIZES[size]} ${className}`}
    >
      {showImage ? (
        <img
          src={withVersion(url, version)}
          alt={`${name || 'Company'} logo`}
          className="size-full scale-[0.92] object-contain object-center"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <span aria-label={`${name || 'Company'} initials`}>{companyInitials(name)}</span>
      )}
    </span>
  )
}

export function DocumentLogo({ name, url, version = 0 }: Omit<CompanyLogoProps, 'size' | 'className'>) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  if (!url || failedUrl === url) return null

  return (
    <img
      src={withVersion(url, version)}
      alt={`${name || 'Company'} logo`}
      className="h-28 w-auto max-w-64 object-contain mix-blend-multiply"
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(url)}
    />
  )
}
