'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { t, type Lang } from '@/lib/i18n'
import { ICON_COLORS, THEMES, type IconColor, type ThemeId } from '@/lib/prefs'
import type { PushStatus } from '@/lib/use-push'
import { cn } from '@/lib/utils'

const THEME_SWATCH: Record<ThemeId, [string, string]> = {
  obsidian: ['#0b0b0d', '#e0b84f'],
  navy: ['#0e1621', '#3d8bfd'],
  emerald: ['#061a14', '#d4af37'],
  light: ['#f4f6f9', '#1f5fd1'],
}

interface Props {
  lang: Lang
  theme: ThemeId
  icon: IconColor
  onTheme: (t: ThemeId) => void
  onIcon: (c: IconColor) => void
  push: { status: PushStatus; enable: () => void; disable: () => void; test: () => Promise<boolean> }
  onClose: () => void
}

export function SettingsSheet({ lang, theme, icon, onTheme, onIcon, push, onClose }: Props) {
  const d = t(lang)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [testMsg, setTestMsg] = useState<string | null>(null)
  const on = push.status === 'on'
  const switchDisabled = ['loading', 'busy', 'unsupported', 'ios-install', 'denied'].includes(push.status)

  useEffect(() => {
    closeRef.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const notice =
    push.status === 'unsupported'
      ? d.pushUnsupported
      : push.status === 'ios-install'
        ? d.pushIos
        : push.status === 'denied'
          ? d.pushDenied
          : push.status === 'error'
            ? d.pushError
            : null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border bg-popover pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 id="settings-title" className="text-lg font-bold">
            {d.settings}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={d.close}
            className="inline-flex size-9 items-center justify-center rounded-full bg-secondary hover:bg-accent"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto p-4">
          <section aria-labelledby="push-heading" className="flex flex-col gap-3 rounded-lg border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h3 id="push-heading" className="text-sm font-medium">
                  {d.pushTitle}
                </h3>
                <p className="text-pretty text-xs leading-relaxed text-muted-foreground">{d.pushDesc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-labelledby="push-heading"
                disabled={switchDisabled}
                onClick={() => (on ? push.disable() : push.enable())}
                className={cn(
                  'relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50',
                  on ? 'bg-bull' : 'bg-input',
                )}
              >
                <span
                  className={cn('absolute top-1 size-5 rounded-full bg-foreground transition-all', on ? 'left-6' : 'left-1')}
                  aria-hidden="true"
                />
              </button>
            </div>
            {notice && <p className="rounded-md bg-warn/15 px-3 py-2 text-xs leading-relaxed text-warn">{notice}</p>}
            <button
              type="button"
              disabled={!on}
              onClick={async () => {
                setTestMsg(null)
                const ok = await push.test()
                setTestMsg(ok ? d.testSent : d.pushError)
              }}
              className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/20 disabled:opacity-40"
            >
              {d.testNotif}
            </button>
            {testMsg && (
              <p role="status" className="text-xs text-muted-foreground">
                {testMsg}
              </p>
            )}
          </section>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{d.theme}</legend>
            <div className="grid grid-cols-2 gap-2">
              {THEMES.map((id) => {
                const [bg, accent] = THEME_SWATCH[id]
                const active = id === theme
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onTheme(id)}
                    className={cn(
                      'flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors hover:bg-secondary',
                      active && 'border-primary bg-primary/10',
                    )}
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full border" style={{ background: bg }} aria-hidden="true">
                      <span className="size-2.5 rounded-full" style={{ background: accent }} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{d.themes[id]}</span>
                    {active && <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{d.appIcon}</legend>
            <div className="grid grid-cols-4 gap-2">
              {ICON_COLORS.map((c) => {
                const active = c === icon
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onIcon(c)}
                    className={cn(
                      'flex flex-col items-center gap-1.5 rounded-lg border p-2 transition-colors hover:bg-secondary',
                      active && 'border-primary bg-primary/10',
                    )}
                  >
                    <img src={`/api/icon?c=${c}&s=96`} alt="" width={48} height={48} className="size-12 rounded-xl" />
                    <span className="text-center text-[11px] leading-tight">{d.icons[c]}</span>
                  </button>
                )
              })}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{d.iconNote}</p>
          </fieldset>
        </div>
      </div>
    </div>
  )
}
