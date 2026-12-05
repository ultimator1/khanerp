import { getAccess } from '@/lib/access'
import { db } from '@/lib/db'
import { businessSettings } from '@/lib/db/schema'
import { get } from '@vercel/blob'
import { eq } from 'drizzle-orm'
import { NextResponse, type NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const [row] = await db
    .select({
      source: businessSettings.logoSource,
      path: businessSettings.logoBlobPath,
      isPublic: businessSettings.logoPublic,
    })
    .from(businessSettings)
    .where(eq(businessSettings.id, 1))
    .limit(1)

  if (row?.source !== 'upload' || !row.path) {
    return new NextResponse('Not found', { status: 404 })
  }

  const isPublic = row.isPublic === true
  if (!isPublic) {
    const access = await getAccess()
    if (!access) return new NextResponse('Unauthorized', { status: 401 })
  }

  const result = await get(row.path, {
    access: 'private',
    ifNoneMatch: request.headers.get('if-none-match') ?? undefined,
  })
  if (!result) return new NextResponse('Not found', { status: 404 })

  const cacheControl = isPublic
    ? 'public, max-age=300, stale-while-revalidate=86400'
    : 'private, no-cache'

  if (result.statusCode === 304) {
    return new NextResponse(null, {
      status: 304,
      headers: { ETag: result.blob.etag, 'Cache-Control': cacheControl },
    })
  }

  return new NextResponse(result.stream, {
    headers: {
      'Content-Type': result.blob.contentType,
      ETag: result.blob.etag,
      'Cache-Control': cacheControl,
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
