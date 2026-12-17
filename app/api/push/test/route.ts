import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db, hasDatabaseUrl } from '@/lib/db'
import { pushSubscriptions } from '@/lib/db/schema'
import { sendPush } from '@/lib/push'
import { parseEndpoint } from '@/lib/push-validate'
import { testMessage } from '@/lib/notify-text'
import { isLang } from '@/lib/i18n'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (!hasDatabaseUrl) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 })
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null
  const endpoint = parseEndpoint(body?.endpoint)
  if (!endpoint) return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  const [sub] = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint)).limit(1)
  if (!sub) return NextResponse.json({ error: 'Not subscribed' }, { status: 404 })
  const ok = await sendPush(sub, testMessage(isLang(sub.lang) ? sub.lang : 'id'))
  return NextResponse.json({ ok }, { status: ok ? 200 : 502 })
}
