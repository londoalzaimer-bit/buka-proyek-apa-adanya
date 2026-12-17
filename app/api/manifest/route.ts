import { NextResponse, type NextRequest } from 'next/server'
import { ICON_PALETTE, parseIconColor } from '@/lib/icon-palette'

export function GET(request: NextRequest) {
  const c = parseIconColor(request.nextUrl.searchParams.get('c'))
  const icon = (s: number) => ({ src: `/api/icon?c=${c}&s=${s}`, sizes: `${s}x${s}`, type: 'image/png' })
  return NextResponse.json(
    {
      name: 'XAU Kalender',
      short_name: 'XAU Kalender',
      description: 'Kalender ekonomi USD dalam WIB dengan prediksi XAU/USD pra-rilis.',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: ICON_PALETTE[c].bg,
      theme_color: ICON_PALETTE[c].bg,
      icons: [icon(192), icon(512), { ...icon(512), purpose: 'maskable' }],
    },
    { headers: { 'Content-Type': 'application/manifest+json' } },
  )
}
