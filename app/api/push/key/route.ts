import { NextResponse } from 'next/server'
import { getVapidKeys } from '@/lib/push'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { publicKey } = await getVapidKeys()
    return NextResponse.json({ publicKey })
  } catch (error) {
    console.log('[v0] VAPID key error:', (error as Error).message)
    return NextResponse.json({ error: 'Push unavailable' }, { status: 503 })
  }
}
