'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import type { CalendarEvent, CalendarResponse } from '@/lib/calendar-types'
import { evaluateRelease, predictPreRelease, resolveIndicators, type ReleaseEvaluation } from '@/lib/analysis'
import { addDaysToKey, formatGroupLabel, inReleaseWindow, wibDateKey, weekKeys } from '@/lib/wib'
import { t } from '@/lib/i18n'
import { THEME_BAR, usePrefs, type IconColor, type ThemeId } from '@/lib/prefs'
import { usePush } from '@/lib/use-push'
import { CalendarHeader } from './calendar-header'
import { PeriodTabs, type Period } from './period-tabs'
import { EventCard } from './event-card'
import { PredictionModal } from './prediction-modal'
import { SettingsSheet } from './settings-sheet'

const LIVE_REFRESH_MS = 15_000
const IDLE_REFRESH_MS = 5 * 60_000

const fetcher = async ([url, live]: [string, boolean]): Promise<CalendarResponse> => {
  const res = await fetch(live ? `${url}?fresh=1&_=${Date.now()}` : url, { cache: 'no-store' })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error ?? 'Load failed')
  return json
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

function keysForPeriod(period: Period, todayKey: string) {
  switch (period) {
    case 'yesterday':
      return [addDaysToKey(todayKey, -1)]
    case 'today':
      return [todayKey]
    case 'tomorrow':
      return [addDaysToKey(todayKey, 1)]
    case 'thisWeek':
      return weekKeys(todayKey, 0)
    case 'nextWeek':
      return weekKeys(todayKey, 1)
  }
}

function applyTheme(theme: ThemeId) {
  const root = document.documentElement
  root.dataset.theme = theme
  root.classList.toggle('dark', theme !== 'light')
  root.style.colorScheme = theme === 'light' ? 'light' : 'dark'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BAR[theme])
}

function applyIcon(icon: IconColor) {
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', `/api/manifest?c=${icon}`)
  document.querySelectorAll('link[rel="apple-touch-icon"]').forEach((l) => l.setAttribute('href', `/api/icon?c=${icon}&s=180`))
  document.querySelectorAll('link[rel="icon"]').forEach((l) => l.setAttribute('href', `/api/icon?c=${icon}&s=192`))
}

export function XauCalendar() {
  const [prefs, setPrefs] = usePrefs()
  const { lang, filter, theme, icon } = prefs
  const d = t(lang)
  const now = useNow(1000)
  const [live, setLive] = useState(false)

  const { data, error, isLoading, isValidating, mutate } = useSWR(['/api/calendar', live] as [string, boolean], fetcher, {
    revalidateOnFocus: true,
    keepPreviousData: true,
    refreshInterval: live ? LIVE_REFRESH_MS : IDLE_REFRESH_MS,
  })
  const [period, setPeriod] = useState<Period>('thisWeek')
  const [selected, setSelected] = useState<CalendarEvent | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const events = useMemo(() => data?.events ?? [], [data])
  const history = useMemo(() => data?.history ?? [], [data])
  const macro = data?.macro ?? null
  const todayKey = now ? wibDateKey(now) : null

  const nextLive = now !== null && inReleaseWindow(events, now)
  useEffect(() => {
    if (nextLive !== live) setLive(nextLive)
  }, [nextLive, live])

  useEffect(() => applyTheme(theme), [theme])
  useEffect(() => applyIcon(icon), [icon])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const impacts = useMemo(() => (['High', 'Medium', 'Low'] as const).filter((k) => filter[k]), [filter])
  const push = usePush(lang, impacts as unknown as string[])

  const groups = useMemo(() => {
    if (!todayKey) return []
    return keysForPeriod(period, todayKey)
      .map((key) => ({
        key,
        items: events.filter((e) => e.dateKey === key && (e.impact === 'Holiday' ? filter.Low : filter[e.impact])),
      }))
      .filter((g) => g.items.length > 0)
  }, [events, period, todayKey, filter])

  const evaluations = useMemo(() => {
    const map = new Map<string, ReleaseEvaluation>()
    for (const e of events) {
      if (!e.actual.trim() || e.impact === 'Holiday') continue
      const ev = evaluateRelease(e, predictPreRelease(e, events, history, macro))
      if (ev) map.set(e.id, ev)
    }
    return map
  }, [events, history, macro])

  const indicators = useMemo(
    () => (selected ? resolveIndicators(selected, events, history, Date.now()) : []),
    [selected, events, history],
  )
  const selectedLive = selected ? (events.find((e) => e.id === selected.id) ?? selected) : null
  const closeModal = useCallback(() => setSelected(null), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-background">
      <div className="sticky top-0 z-20 shadow-lg shadow-background/40">
        <CalendarHeader
          lang={lang}
          onLangChange={(l) => setPrefs({ lang: l })}
          refreshing={isValidating}
          onRefresh={() => mutate()}
          filter={filter}
          onFilterChange={(f) => setPrefs({ filter: f })}
          onOpenSettings={() => setSettingsOpen(true)}
          pushOn={push.status === 'on'}
        />
        <PeriodTabs value={period} onChange={setPeriod} lang={lang} />
        {live && (
          <p role="status" className="flex items-center gap-2 bg-warn/15 px-4 py-1.5 text-[11px] font-medium text-warn">
            <span className="size-1.5 animate-pulse rounded-full bg-current" aria-hidden="true" />
            {d.liveWindow}
          </p>
        )}
      </div>

      <main className="flex flex-1 flex-col" aria-busy={isLoading}>
        {error && !data ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-20 text-center">
            <p className="text-sm text-muted-foreground">{d.loadError}</p>
            <button type="button" onClick={() => mutate()} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
              {d.retry}
            </button>
          </div>
        ) : isLoading || !now ? (
          <div className="flex flex-col" aria-label={d.loading}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-36 animate-pulse border-b bg-card" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-6 py-24">
            <p className="text-base text-muted-foreground">{d.noEvents}</p>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.key} aria-labelledby={`day-${group.key}`}>
              <h2
                id={`day-${group.key}`}
                className="sticky top-[100px] z-10 flex items-center justify-between bg-muted px-4 py-2 text-[13px] font-medium"
              >
                <span>{formatGroupLabel(group.key, lang)}</span>
                {group.key === todayKey && <span className="text-[11px] uppercase tracking-wide text-primary">{d.todayTag}</span>}
              </h2>
              {group.items.map((e) => (
                <EventCard key={e.id} event={e} now={now} lang={lang} evaluation={evaluations.get(e.id) ?? null} onOpen={setSelected} />
              ))}
            </section>
          ))
        )}
      </main>

      {data && (
        <footer className="px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-[11px] text-muted-foreground">
          {d.sourceFooter}
          {data.source === 'jina' ? d.viaProxy : ''}
          {data.historyAvailable ? d.historyOk : d.historyNo}
          {data.macro?.dxy || data.macro?.us10y ? d.macroOk : ''}
          {d.tzNote}
        </footer>
      )}

      {selectedLive && (
        <PredictionModal
          key={`${selectedLive.id}-${selectedLive.actual}-${lang}`}
          event={selectedLive}
          indicators={indicators}
          history={history}
          macro={macro}
          evaluation={evaluations.get(selectedLive.id) ?? null}
          lang={lang}
          onClose={closeModal}
        />
      )}

      {settingsOpen && (
        <SettingsSheet
          lang={lang}
          theme={theme}
          icon={icon}
          onTheme={(id) => setPrefs({ theme: id })}
          onIcon={(c) => setPrefs({ icon: c })}
          push={push}
          onClose={closeSettings}
        />
      )}
    </div>
  )
}
