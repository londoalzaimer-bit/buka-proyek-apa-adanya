import { NextResponse } from 'next/server'
import { eq, sql } from 'drizzle-orm'
import { db, hasDatabaseUrl } from '@/lib/db'
import { pushSubscriptions } from '@/lib/db/schema'
import { parseEndpoint, parseSubscribeBody } from '@/lib/push-validate'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (!hasDatabaseUrl) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 })
  const parsed = parseSubscribeBody(await request.json().catch(() => null))
  if (!parsed) return NextResponse.json({ error: 'Invalid subscription' }, { status: 400 })
  await db
    .insert(pushSubscriptions)
    .values(parsed)
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { p256dh: parsed.p256dh, auth: parsed.auth, lang: parsed.lang, impacts: parsed.impacts, updatedAt: sql`now()` },
    })
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  if (!hasDatabaseUrl) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 })
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null
  const endpoint = parseEndpoint(body?.endpoint)
  if (!endpoint) return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint))
  return NextResponse.json({ ok: true })
}
