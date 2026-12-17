'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Filter, Lock, RefreshCw, Settings } from 'lucide-react'
import { LANGS, t, type Lang } from '@/lib/i18n'
import type { ImpactFilterState } from '@/lib/prefs'
import { cn } from '@/lib/utils'

const FILTER_ORDER: Array<keyof ImpactFilterState> = ['High', 'Medium', 'Low']
const DOT: Record<keyof ImpactFilterState, string> = { High: 'bg-bear', Medium: 'bg-warn', Low: 'bg-muted-foreground' }

interface Props {
  lang: Lang
  onLangChange: (l: Lang) => void
  refreshing: boolean
  onRefresh: () => void
  filter: ImpactFilterState
  onFilterChange: (next: ImpactFilterState) => void
  onOpenSettings: () => void
  pushOn: boolean
}

const iconBtn =
  'inline-flex size-10 items-center justify-center rounded-full text-foreground/90 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

export function CalendarHeader({ lang, onLangChange, refreshing, onRefresh, filter, onFilterChange, onOpenSettings, pushOn }: Props) {
  const d = t(lang)
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const activeCount = FILTER_ORDER.filter((k) => filter[k]).length
  const allOn = activeCount === FILTER_ORDER.length

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <header className="flex items-center justify-between gap-1 bg-bar px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="truncate text-lg font-medium tracking-tight">{d.appName}</h1>
        <span
          className="hidden items-center gap-1 rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary min-[400px]:inline-flex"
          title={d.usdLocked}
        >
          <Lock className="size-3" aria-hidden="true" />
          USD
          <span className="sr-only">{d.locked}</span>
        </span>
      </div>

      <div className="flex shrink-0 items-center">
        <div role="group" aria-label={d.language} className="mr-1 flex rounded-full bg-secondary p-0.5">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              onClick={() => onLangChange(l)}
              className={cn(
                'rounded-full px-2 py-1 font-mono text-[11px] font-medium uppercase transition-colors',
                lang === l ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {l}
            </button>
          ))}
        </div>

        <button type="button" className={iconBtn} onClick={onRefresh} aria-label={d.refresh} disabled={refreshing}>
          <RefreshCw className={cn('size-5', refreshing && 'animate-spin')} aria-hidden="true" />
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            className={cn(iconBtn, 'relative')}
            onClick={() => setOpen((v) => !v)}
            aria-label={d.filterImpact}
            aria-haspopup="true"
            aria-expanded={open}
          >
            <Filter className="size-5" aria-hidden="true" />
            {!allOn && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary" aria-hidden="true" />}
          </button>
          {open && (
            <div role="menu" aria-label={d.filterMenu} className="absolute right-0 top-11 z-30 w-48 rounded-lg border bg-popover p-1 shadow-xl">
              <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{d.impact}</p>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={allOn}
                onClick={() => onFilterChange({ High: true, Medium: true, Low: true })}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-secondary"
              >
                <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
                <span className="flex-1 text-left">{d.all}</span>
                <Check className={cn('size-4 text-primary', !allOn && 'invisible')} aria-hidden="true" />
              </button>
              {FILTER_ORDER.map((key) => {
                const checked = filter[key]
                return (
                  <button
                    key={key}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={checked}
                    onClick={() => {
                      const next = { ...filter, [key]: !checked }
                      if (FILTER_ORDER.some((k) => next[k])) onFilterChange(next)
                    }}
                    className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-secondary"
                  >
                    <span className={cn('size-2.5 rounded-full', DOT[key])} aria-hidden="true" />
                    <span className="flex-1 text-left">{d.impactLabel[key]}</span>
                    <Check className={cn('size-4 text-primary', !checked && 'invisible')} aria-hidden="true" />
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <button type="button" className={cn(iconBtn, 'relative')} onClick={onOpenSettings} aria-label={d.settings}>
          <Settings className="size-5" aria-hidden="true" />
          {pushOn && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-bull" aria-hidden="true" />}
        </button>
      </div>
    </header>
  )
}
