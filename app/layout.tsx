import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { AppNav } from '@/components/app-nav'
import { Suspense } from 'react'
import './globals.css'

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  title: 'M/S Khan Machinery & Equipment Service | ERP',
  description:
    'Business management for sales, purchases, inventory, customers, suppliers and accounts.',
}

export const viewport: Viewport = {
  themeColor: '#f5f5f2',
  colorScheme: 'light',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-background">
      <body className={`${geistSans.className} ${geistMono.variable} antialiased`}>
        <Suspense fallback={null}>
          <AppNav />
        </Suspense>
        {children}
      </body>
    </html>
  )
}
