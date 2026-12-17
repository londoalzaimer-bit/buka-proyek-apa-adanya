import type { IconColor } from './prefs'

export const ICON_PALETTE: Record<IconColor, { bg: string; gold: string }> = {
  black: { bg: '#0a0a0b', gold: '#d4af37' },
  navy: { bg: '#0f1f3d', gold: '#d4af37' },
  emerald: { bg: '#0b3d2e', gold: '#dcbc5a' },
  white: { bg: '#f7f4ec', gold: '#a8832a' },
}

export const parseIconColor = (v: string | null): IconColor =>
  v === 'navy' || v === 'emerald' || v === 'white' ? v : 'black'
