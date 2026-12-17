import { ImageResponse } from 'next/og'
import type { NextRequest } from 'next/server'
import { ICON_PALETTE, parseIconColor } from '@/lib/icon-palette'

export async function GET(request: NextRequest) {
  const color = parseIconColor(request.nextUrl.searchParams.get('c'))
  const sizeParam = Number(request.nextUrl.searchParams.get('s'))
  const size = [96, 180, 192, 512].includes(sizeParam) ? sizeParam : 512
  const { bg, gold } = ICON_PALETTE[color]
  const u = size / 100

  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center', background: bg }}>
        <div
          style={{
            width: 82 * u,
            height: 82 * u,
            border: `${1.6 * u}px solid ${gold}`,
            borderRadius: 10 * u,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3 * u,
          }}
        >
          <div style={{ color: gold, fontSize: 30 * u, fontWeight: 700, letterSpacing: 2 * u, lineHeight: 1 }}>XAU</div>
          <svg width={52 * u} height={10 * u} viewBox="0 0 52 10">
            <path d="M1 5 C 7.5 -1, 13 11, 19.5 5 S 32 -1, 38.5 5 S 46 10, 51 5" fill="none" stroke={gold} strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <div style={{ color: gold, fontSize: 9 * u, fontWeight: 600, letterSpacing: 1.6 * u, lineHeight: 1 }}>KALENDER</div>
        </div>
      </div>
    ),
    { width: size, height: size, headers: { 'Cache-Control': 'public, max-age=86400, immutable' } },
  )
}
