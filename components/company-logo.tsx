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
  sm: 'size-8 text-xs',
  md: 'size-12 text-sm',
  lg: 'size-20 text-xl',
}

export function CompanyLogo({ name, url, version = 0, size = 'md', className = '' }: CompanyLogoProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = url !== null && failedUrl !== url
  const src = url ? `${url}${url.includes('?') ? '&' : '?'}v=${version}` : ''

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface font-semibold text-primary ${SIZES[size]} ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={`${name || 'Company'} logo`}
          className="size-full object-cover object-center"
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
  const src = `${url}${url.includes('?') ? '&' : '?'}v=${version}`

  return (
    <img
      src={src}
      alt={`${name || 'Company'} logo`}
      className="h-16 w-auto max-w-48 object-contain"
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(url)}
    />
  )
}
