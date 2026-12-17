'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { isLang, type Lang } from './i18n'

export type ThemeId = 'navy' | 'obsidian' | 'emerald' | 'light'
export type IconColor = 'black' | 'navy' | 'emerald' | 'white'
export type ImpactFilterState = Record<'High' | 'Medium' | 'Low', boolean>

export interface Prefs {
  lang: Lang
  theme: ThemeId
  icon: IconColor
  filter: ImpactFilterState
}

export const THEMES: ThemeId[] = ['obsidian', 'navy', 'emerald', 'light']
export const ICON_COLORS: IconColor[] = ['black', 'navy', 'emerald', 'white']
export const PREFS_KEY = 'xau-prefs'

export const DEFAULT_PREFS: Prefs = {
  lang: 'id',
  theme: 'navy',
  icon: 'black',
  filter: { High: true, Medium: true, Low: true },
}

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)

function parse(raw: string | null): Prefs {
  if (!raw) return DEFAULT_PREFS
  try {
    const p = JSON.parse(raw) as Partial<Prefs>
    const f = (p.filter ?? {}) as Partial<ImpactFilterState>
    const filter = { High: bool(f.High, true), Medium: bool(f.Medium, true), Low: bool(f.Low, true) }
    return {
      lang: isLang(p.lang) ? p.lang : DEFAULT_PREFS.lang,
      theme: THEMES.includes(p.theme as ThemeId) ? (p.theme as ThemeId) : DEFAULT_PREFS.theme,
      icon: ICON_COLORS.includes(p.icon as IconColor) ? (p.icon as IconColor) : DEFAULT_PREFS.icon,
      filter: filter.High || filter.Medium || filter.Low ? filter : DEFAULT_PREFS.filter,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

let cacheRaw: string | null | undefined
let cacheValue: Prefs = DEFAULT_PREFS
const listeners = new Set<() => void>()

function read(): Prefs {
  const raw = localStorage.getItem(PREFS_KEY)
  if (raw !== cacheRaw) {
    cacheRaw = raw
    cacheValue = parse(raw)
  }
  return cacheValue
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => e.key === PREFS_KEY && cb()
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

export function usePrefs() {
  const prefs = useSyncExternalStore(subscribe, read, () => DEFAULT_PREFS)
  const update = useCallback((patch: Partial<Prefs>) => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...read(), ...patch }))
    listeners.forEach((l) => l())
  }, [])
  return [prefs, update] as const
}

export const THEME_BAR: Record<ThemeId, string> = {
  navy: '#142133',
  obsidian: '#141417',
  emerald: '#0c2c23',
  light: '#ffffff',
}

/** Inline pre-hydration script so the saved theme paints on first frame (no flash). */
export const themeBootScript = `try{var p=JSON.parse(localStorage.getItem('${PREFS_KEY}')||'{}');var t=['navy','obsidian','emerald','light'].indexOf(p.theme)>-1?p.theme:'navy';var d=document.documentElement;d.dataset.theme=t;d.classList.toggle('dark',t!=='light');d.style.colorScheme=t==='light'?'light':'dark';if(p.lang==='en')d.lang='en'}catch(e){}`
