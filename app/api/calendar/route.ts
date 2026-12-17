import { NextResponse, type NextRequest } from 'next/server'
import { getCalendar } from '@/lib/calendar-data'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const body = await getCalendar({ fresh: request.nextUrl.searchParams.get('fresh') === '1' })
    return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.log('[v0] Calendar fetch failed:', (error as Error).message)
    return NextResponse.json({ error: 'Gagal mengambil data kalender. Coba lagi.' }, { status: 502 })
  }
}
