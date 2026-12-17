import { inArray, sql } from 'drizzle-orm'
import type { CalendarEvent, CalendarResponse, HistoryEvent, Impact, MacroQuote, MacroSnapshot } from './calendar-types'
import { translateTitle } from './translate'
import { inReleaseWindow, wibDateKey, wibTime } from './wib'
import { db } from './db'
import { eventSnapshots } from './db/schema'

const DIRECT_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json'
const JINA_URL = 'https://r.jina.ai/http://nfs.faireconomy.media/ff_calendar_thisweek.json'
const HEADERS = { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json, text/plain, */*' }
const FRESH_THROTTLE_MS = 10_000

interface RawEvent {
  title?: string
  country?: string
  date?: string
  impact?: string
  forecast?: string
  previous?: string
  actual?: string
}

function extractJsonArray(text: string): RawEvent[] {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start === -1 || end <= start) throw new Error('JSON array not found')
  const parsed = JSON.parse(text.slice(start, end + 1))
  if (!Array.isArray(parsed)) throw new Error('Not an array')
  return parsed
}

/** In a release window, bypass every cache layer (Next data cache, CDN, proxy) with a unique query + no-store. */
async function fetchRaw(fresh: boolean): Promise<{ data: RawEvent[]; source: CalendarResponse['source'] }> {
  const bust = `?_=${Date.now()}`
  const init = (extra?: Record<string, string>): RequestInit =>
    fresh
      ? { headers: { ...HEADERS, 'Cache-Control': 'no-cache', Pragma: 'no-cache', ...extra }, cache: 'no-store' }
      : { headers: HEADERS, next: { revalidate: 120 } }
  try {
    const res = await fetch(fresh ? DIRECT_URL + bust : DIRECT_URL, init())
    if (!res.ok) throw new Error(`Direct ${res.status}`)
    return { data: extractJsonArray(await res.text()), source: 'direct' }
  } catch (error) {
    console.log('[v0] Direct calendar fetch failed, using Jina fallback:', (error as Error).message)
    const res = await fetch(fresh ? JINA_URL + bust : JINA_URL, init({ 'X-No-Cache': 'true' }))
    if (!res.ok) throw new Error(`Jina ${res.status}`)
    return { data: extractJsonArray(await res.text()), source: 'jina' }
  }
}

const IMPACTS: Impact[] = ['High', 'Medium', 'Low', 'Holiday']

function normalize(raw: RawEvent[]): CalendarEvent[] {
  return raw
    .filter((e) => e.country === 'USD' && e.title && e.date)
    .map((e, i) => {
      const timestamp = new Date(e.date as string).getTime()
      const impact = IMPACTS.includes(e.impact as Impact) ? (e.impact as Impact) : 'Low'
      return {
        id: `${timestamp}-${i}`,
        key: `${timestamp}-${e.title}`,
        title: e.title as string,
        titleId: translateTitle(e.title as string),
        impact,
        timestamp,
        dateKey: wibDateKey(timestamp),
        timeWIB: wibTime(timestamp),
        forecast: e.forecast ?? '',
        previous: e.previous ?? '',
        actual: e.actual ?? '',
      }
    })
    .filter((e) => Number.isFinite(e.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp)
}

const TV_URL = 'https://economic-calendar.tradingview.com/events'
const TV_HEADERS = {
  Origin: 'https://www.tradingview.com',
  Referer: 'https://www.tradingview.com/',
  'User-Agent': 'Mozilla/5.0',
  Accept: 'application/json',
}
const HISTORY_DAYS = 200

interface RawTvEvent {
  title?: string
  date?: string
  actual?: number | null
  forecast?: number | null
  previous?: number | null
  unit?: string | null
  scale?: string | null
}

function formatTvValue(n: number | null | undefined, unit?: string | null, scale?: string | null): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return ''
  if (!scale && !unit && Math.abs(n) >= 1000) return `${+(n / 1000).toFixed(1)}K`
  return `${n}${scale ?? ''}${unit ?? ''}`
}

async function fetchHistory(): Promise<HistoryEvent[]> {
  const to = new Date()
  const from = new Date(to.getTime() - HISTORY_DAYS * 86_400_000)
  const url = `${TV_URL}?from=${from.toISOString().slice(0, 13)}:00:00.000Z&to=${to.toISOString().slice(0, 13)}:00:00.000Z&countries=US`
  const res = await fetch(url, { headers: TV_HEADERS, next: { revalidate: 900 } })
  if (!res.ok) throw new Error(`TradingView ${res.status}`)
  const json = (await res.json()) as { result?: RawTvEvent[] }
  if (!Array.isArray(json.result)) throw new Error('TradingView payload invalid')
  return json.result
    .filter((e) => e.title && e.date)
    .map((e) => ({
      title: e.title as string,
      timestamp: new Date(e.date as string).getTime(),
      actual: formatTvValue(e.actual, e.unit, e.scale),
      forecast: formatTvValue(e.forecast, e.unit, e.scale),
      previous: formatTvValue(e.previous, e.unit, e.scale),
    }))
    .filter((e) => Number.isFinite(e.timestamp))
    .sort((a, b) => b.timestamp - a.timestamp)
}

const YAHOO = 'https://query1.finance.yahoo.com/v8/finance/chart/'

/** 24h change from hourly closes. DXY in %, US10Y (^TNX quotes yield in %) in basis points. */
async function fetchQuote(symbol: string, mode: 'pct' | 'bp', fresh: boolean): Promise<MacroQuote | null> {
  const res = await fetch(`${YAHOO}${encodeURIComponent(symbol)}?interval=1h&range=5d`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    next: { revalidate: fresh ? 60 : 300 },
  })
  if (!res.ok) throw new Error(`Yahoo ${symbol} ${res.status}`)
  const json = await res.json()
  const r = json?.chart?.result?.[0]
  const ts: number[] = r?.timestamp ?? []
  const closes: Array<number | null> = r?.indicators?.quote?.[0]?.close ?? []
  const points = ts.map((t, i) => ({ t, c: closes[i] })).filter((p): p is { t: number; c: number } => typeof p.c === 'number')
  const lastPoint = points.at(-1)
  if (!lastPoint) return null
  const last = typeof r.meta?.regularMarketPrice === 'number' ? r.meta.regularMarketPrice : lastPoint.c
  const base = [...points].reverse().find((p) => p.t <= lastPoint.t - 24 * 3600) ?? points[0]
  const change = mode === 'pct' ? ((last - base.c) / base.c) * 100 : (last - base.c) * 100
  return { last, change: +change.toFixed(3) }
}

async function fetchMacro(fresh: boolean): Promise<MacroSnapshot> {
  const [dxy, us10y] = await Promise.allSettled([fetchQuote('DX-Y.NYB', 'pct', fresh), fetchQuote('^TNX', 'bp', fresh)])
  if (dxy.status === 'rejected') console.log('[v0] DXY fetch failed:', (dxy.reason as Error).message)
  if (us10y.status === 'rejected') console.log('[v0] US10Y fetch failed:', (us10y.reason as Error).message)
  return {
    dxy: dxy.status === 'fulfilled' ? dxy.value : null,
    us10y: us10y.status === 'fulfilled' ? us10y.value : null,
  }
}

/** Remembers the first-seen Seb. per event so a revision published at release time is flagged. */
async function applyRevisions(events: CalendarEvent[]): Promise<CalendarEvent[]> {
  if (!events.length || !process.env.DATABASE_URL) return events
  try {
    const keys = events.map((e) => e.key)
    const rows = await db.select().from(eventSnapshots).where(inArray(eventSnapshots.eventKey, keys))
    const known = new Map(rows.map((r) => [r.eventKey, r]))
    const changed = events.filter((e) => {
      const r = known.get(e.key)
      return !r || r.previous !== e.previous || r.actual !== e.actual
    })
    if (changed.length) {
      await db
        .insert(eventSnapshots)
        .values(changed.map((e) => ({ eventKey: e.key, previous: e.previous, actual: e.actual, originalPrevious: e.previous })))
        .onConflictDoUpdate({
          target: eventSnapshots.eventKey,
          set: {
            previous: sql`excluded.previous`,
            actual: sql`excluded.actual`,
            originalPrevious: sql`CASE WHEN ${eventSnapshots.originalPrevious} = '' THEN excluded.previous ELSE ${eventSnapshots.originalPrevious} END`,
            updatedAt: sql`now()`,
          },
        })
    }
    return events.map((e) => {
      const original = known.get(e.key)?.originalPrevious
      return original && e.previous && original !== e.previous ? { ...e, revisedFrom: original } : e
    })
  } catch (error) {
    console.log('[v0] Revision tracking unavailable:', (error as Error).message)
    return events
  }
}

let lastEvents: CalendarEvent[] = []
let freshCache: { at: number; value: CalendarResponse } | null = null

export async function getCalendar(opts: { fresh?: boolean } = {}): Promise<CalendarResponse> {
  const now = Date.now()
  const fresh = Boolean(opts.fresh) || inReleaseWindow(lastEvents, now)
  if (fresh && freshCache && now - freshCache.at < FRESH_THROTTLE_MS) return freshCache.value

  const [calendar, history, macro] = await Promise.allSettled([fetchRaw(fresh), fetchHistory(), fetchMacro(fresh)])
  if (calendar.status === 'rejected') throw calendar.reason
  if (history.status === 'rejected') console.log('[v0] TradingView history fetch failed:', (history.reason as Error).message)
  const { data, source } = calendar.value
  const events = await applyRevisions(normalize(data))
  lastEvents = events

  const value: CalendarResponse = {
    events,
    history: history.status === 'fulfilled' ? history.value : [],
    historyAvailable: history.status === 'fulfilled',
    macro: macro.status === 'fulfilled' ? macro.value : { dxy: null, us10y: null },
    source,
    fresh,
    fetchedAt: new Date().toISOString(),
  }
  if (fresh) freshCache = { at: now, value }
  return value
}
