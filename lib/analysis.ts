import type { CalendarEvent, HistoryEvent, MacroSnapshot } from './calendar-types'
import type { Lang } from './i18n'

export type Direction = 'down' | 'up' | 'neutral'
export type Verdict = 'hawkish' | 'dovish' | 'neutral'
type Category = 'rate' | 'inflation' | 'labor' | 'spending' | 'other'

export interface IndicatorDef {
  key: string
  label: string
  labelEn: string
  ffPattern: RegExp
  tvPattern: RegExp
  inverted: boolean
  weight: number
}

export type ReadingSource = { kind: 'weekActual'; time: string } | { kind: 'weekCons' } | { kind: 'history'; timestamp: number }

export interface IndicatorReading {
  def: IndicatorDef
  current: string
  previous: string
  basis: 'Cons' | 'Ber.'
  source: ReadingSource
  isMain: boolean
}

export const INDICATORS: Record<string, IndicatorDef> = {
  rate: { key: 'rate', label: 'Suku Bunga Fed', labelEn: 'Fed Funds Rate', ffPattern: /^Federal Funds Rate/i, tvPattern: /^(Fed )?Interest Rate( Decision)?$/i, inverted: false, weight: 3 },
  cpi: { key: 'cpi', label: 'CPI y/y', labelEn: 'CPI y/y', ffPattern: /^CPI y\/y/i, tvPattern: /^Inflation Rate YoY$/i, inverted: false, weight: 2 },
  coreCpi: { key: 'coreCpi', label: 'Core CPI m/m', labelEn: 'Core CPI m/m', ffPattern: /^Core CPI m\/m/i, tvPattern: /^Core Inflation Rate MoM$/i, inverted: false, weight: 2 },
  ppi: { key: 'ppi', label: 'PPI m/m', labelEn: 'PPI m/m', ffPattern: /^PPI m\/m/i, tvPattern: /^PPI MoM$/i, inverted: false, weight: 1.5 },
  corePce: { key: 'corePce', label: 'Core PCE m/m', labelEn: 'Core PCE m/m', ffPattern: /^Core PCE Price Index m\/m/i, tvPattern: /^Core PCE Price Index MoM$/i, inverted: false, weight: 2 },
  nfp: { key: 'nfp', label: 'NFP', labelEn: 'NFP', ffPattern: /^Non-Farm Employment Change/i, tvPattern: /^Non Farm Payrolls$/i, inverted: false, weight: 2 },
  adp: { key: 'adp', label: 'ADP Non-Farm', labelEn: 'ADP Non-Farm', ffPattern: /^ADP Non-Farm Employment Change/i, tvPattern: /^ADP Employment Change$/i, inverted: false, weight: 1 },
  claims: { key: 'claims', label: 'Klaim Pengangguran', labelEn: 'Jobless Claims', ffPattern: /^Unemployment Claims/i, tvPattern: /^Initial Jobless Claims$/i, inverted: true, weight: 1 },
  retail: { key: 'retail', label: 'Retail Sales m/m', labelEn: 'Retail Sales m/m', ffPattern: /^Retail Sales m\/m/i, tvPattern: /^Retail Sales MoM$/i, inverted: false, weight: 1.5 },
}

export const indicatorLabel = (def: IndicatorDef, lang: Lang) => (lang === 'en' ? def.labelEn : def.label)

const CATEGORY_SETS: Record<Category, string[]> = {
  rate: ['rate', 'cpi', 'nfp', 'adp', 'claims', 'retail'],
  inflation: ['ppi', 'corePce', 'coreCpi', 'cpi'],
  labor: ['nfp', 'adp', 'claims', 'coreCpi', 'retail'],
  spending: ['retail', 'coreCpi', 'nfp', 'claims'],
  other: ['rate', 'cpi', 'nfp', 'claims', 'retail'],
}

const MAIN_EVENT_BOOST = 2.5

function categorize(title: string): Category {
  if (/FOMC|Federal Funds|Fed |Powell|Interest Rate|Monetary/i.test(title)) return 'rate'
  if (/CPI|PPI|PCE|Inflation|Price Index/i.test(title)) return 'inflation'
  if (/Non-Farm|ADP|Unemployment|Jobless|Claims|Payroll|JOLTS|Hourly Earnings|Employment/i.test(title)) return 'labor'
  if (/Retail|Consumer|Spending|Sentiment/i.test(title)) return 'spending'
  return 'other'
}

export function parseNumber(raw: string): number | null {
  const match = raw.replace(/,/g, '').match(/-?\d+(\.\d+)?/)
  if (!match) return null
  let n = parseFloat(match[0])
  if (/\dK\b/i.test(raw)) n *= 1e3
  else if (/\dM\b/i.test(raw)) n *= 1e6
  else if (/\dB\b/i.test(raw)) n *= 1e9
  return n
}

const hasNumber = (v: string) => parseNumber(v) !== null

const mainDefFor = (title: string) => Object.values(INDICATORS).find((d) => d.ffPattern.test(title))

function readFromWeek(def: IndicatorDef, events: CalendarEvent[], now: number, mainId: string) {
  const matches = events.filter((e) => def.ffPattern.test(e.title)).sort((a, b) => b.timestamp - a.timestamp)
  const main = matches.find((e) => e.id === mainId)
  const ordered = main ? [main, ...matches.filter((e) => e !== main)] : matches
  for (const e of ordered) {
    if (!hasNumber(e.previous)) continue
    if (e.actual && e.timestamp <= now && hasNumber(e.actual)) {
      return { current: e.actual, previous: e.previous, basis: 'Ber.' as const, source: { kind: 'weekActual', time: e.timeWIB } as const }
    }
    if (hasNumber(e.forecast)) {
      return { current: e.forecast, previous: e.previous, basis: 'Cons' as const, source: { kind: 'weekCons' } as const }
    }
  }
  return null
}

function readFromHistory(def: IndicatorDef, history: HistoryEvent[]) {
  const e = history.find((h) => def.tvPattern.test(h.title) && hasNumber(h.previous) && (hasNumber(h.actual) || hasNumber(h.forecast)))
  if (!e) return null
  const released = hasNumber(e.actual)
  return {
    current: released ? e.actual : e.forecast,
    previous: e.previous,
    basis: released ? ('Ber.' as const) : ('Cons' as const),
    source: { kind: 'history', timestamp: e.timestamp } as const,
  }
}

export function resolveIndicators(
  event: CalendarEvent,
  events: CalendarEvent[],
  history: HistoryEvent[],
  now: number,
): IndicatorReading[] {
  const keys = CATEGORY_SETS[categorize(event.title)]
  const mainKey = mainDefFor(event.title)?.key
  const ordered = mainKey ? [mainKey, ...keys.filter((k) => k !== mainKey)] : keys
  const readings: IndicatorReading[] = []
  for (const key of ordered) {
    const def = INDICATORS[key]
    const reading = readFromWeek(def, events, now, event.id) ?? readFromHistory(def, history)
    if (reading) readings.push({ def, ...reading, isMain: key === mainKey })
  }
  return readings
}

export function directionFor(def: IndicatorDef, current: string, previous: string): Direction {
  const cur = parseNumber(current)
  const prev = parseNumber(previous)
  if (cur === null || prev === null || cur === prev) return 'neutral'
  return cur > prev !== def.inverted ? 'down' : 'up'
}

function strengthFor(current: string, previous: string): number {
  const cur = parseNumber(current)
  const prev = parseNumber(previous)
  if (cur === null || prev === null) return 0
  const relative = Math.abs(cur - prev) / Math.max(Math.abs(prev) * 0.05, 0.05)
  return Math.min(1, Math.max(0.35, relative))
}

export interface ScoredRow {
  def: IndicatorDef
  current: string
  previous: string
  basis: 'Cons' | 'Ber.'
  isMain: boolean
  direction: Direction
}

/** Original momentum engine: weighted Cons/Ber. vs Seb. score, normalized to [-1, 1] (+ = hawkish). */
export function momentumScore(rows: ScoredRow[]): number {
  let total = 0
  let score = 0
  for (const r of rows) {
    const w = r.def.weight * (r.isMain ? MAIN_EVENT_BOOST : 1)
    total += w
    if (r.direction === 'neutral') continue
    score += (r.direction === 'down' ? 1 : -1) * w * strengthFor(r.current, r.previous)
  }
  return total ? score / total : 0
}

export function scoreBias(rows: ScoredRow[]): { verdict: Verdict; probability: number } {
  const normalized = momentumScore(rows)
  return toVerdict(normalized)
}

function toVerdict(normalized: number): { verdict: Verdict; probability: number } {
  const probability = Math.min(95, Math.round(50 + Math.abs(normalized) * 125))
  const verdict: Verdict = Math.abs(normalized) < 0.1 ? 'neutral' : normalized > 0 ? 'hawkish' : 'dovish'
  return { verdict, probability }
}

const clamp = (n: number) => Math.max(-1, Math.min(1, n))

export interface HistoricalTrack {
  samples: number
  hawkish: number
  dovish: number
  inline: number
  score: number
}

const MIN_HISTORY_SAMPLES = 3
const MAX_HISTORY_SAMPLES = 6

/** Beat/miss record of the last 3–6 releases of this indicator (Actual vs Cons), + = hawkish surprises dominate. */
export function historicalTrack(event: CalendarEvent, history: HistoryEvent[]): HistoricalTrack | null {
  const def = mainDefFor(event.title)
  if (!def) return null
  const cutoff = event.timestamp - 3_600_000
  const items = history
    .filter((h) => h.timestamp < cutoff && def.tvPattern.test(h.title) && hasNumber(h.actual) && hasNumber(h.forecast))
    .slice(0, MAX_HISTORY_SAMPLES)
  if (items.length < MIN_HISTORY_SAMPLES) return null
  let hawkish = 0
  let dovish = 0
  let inline = 0
  for (const h of items) {
    const a = parseNumber(h.actual) as number
    const f = parseNumber(h.forecast) as number
    if (a === f) inline++
    else if (a > f !== def.inverted) hawkish++
    else dovish++
  }
  return { samples: items.length, hawkish, dovish, inline, score: (hawkish - dovish) / items.length }
}

const DXY_FULL_SCALE_PCT = 0.5
const US10Y_FULL_SCALE_BP = 8

/** 24h DXY % change and US10Y bp change, + = USD/yields rising (hawkish for gold). */
export function macroScore(macro: MacroSnapshot | null | undefined): number | null {
  if (!macro) return null
  const parts: number[] = []
  if (macro.dxy) parts.push(clamp(macro.dxy.change / DXY_FULL_SCALE_PCT))
  if (macro.us10y) parts.push(clamp(macro.us10y.change / US10Y_FULL_SCALE_BP))
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null
}

export const PILLAR_WEIGHTS = { momentum: 0.5, history: 0.3, macro: 0.2 }

export interface ThreePillarResult {
  verdict: Verdict
  probability: number
  combined: number
  momentum: number
  history: number | null
  macro: number | null
}

/** Redistributes unavailable pillar weight proportionally across the pillars with data. */
export function scoreThreePillar(rows: ScoredRow[], track: HistoricalTrack | null, macro: number | null): ThreePillarResult {
  const momentum = momentumScore(rows)
  const history = track ? track.score : null
  const available = [
    { weight: PILLAR_WEIGHTS.momentum, score: momentum },
    ...(history === null ? [] : [{ weight: PILLAR_WEIGHTS.history, score: history }]),
    ...(macro === null ? [] : [{ weight: PILLAR_WEIGHTS.macro, score: macro }]),
  ]
  const totalWeight = available.reduce((sum, pillar) => sum + pillar.weight, 0)
  const combined = totalWeight
    ? available.reduce((sum, pillar) => sum + (pillar.weight / totalWeight) * pillar.score, 0)
    : 0
  return { ...toVerdict(combined), combined, momentum, history, macro }
}

export const toScoredRows = (indicators: IndicatorReading[], values?: string[]): Array<IndicatorReading & ScoredRow> =>
  indicators.map((ind, i) => {
    const current = values?.[i] ?? ind.current
    return { ...ind, current, direction: directionFor(ind.def, current, ind.previous) }
  })

/** Prediction as it stood just before release: main event uses Cons, history excludes this release. */
export function predictPreRelease(event: CalendarEvent, events: CalendarEvent[], history: HistoryEvent[], macro: MacroSnapshot | null) {
  const priorHistory = history.filter((h) => h.timestamp < event.timestamp - 3_600_000)
  const rows = toScoredRows(resolveIndicators(event, events, priorHistory, event.timestamp - 1))
  return scoreThreePillar(rows, historicalTrack(event, priorHistory), macroScore(macro))
}

const INVERTED_EVENT = /Unemployment|Jobless Claims/i

export interface ReleaseEvaluation {
  valid: boolean
  predicted: Verdict
  probability: number
  actualVerdict: Verdict
}

export function evaluateRelease(event: CalendarEvent, predicted: { verdict: Verdict; probability: number }): ReleaseEvaluation | null {
  const a = parseNumber(event.actual)
  const f = parseNumber(event.forecast)
  if (a === null || f === null) return null
  const inverted = mainDefFor(event.title)?.inverted ?? INVERTED_EVENT.test(event.title)
  const actualVerdict: Verdict = a === f ? 'neutral' : a > f !== inverted ? 'hawkish' : 'dovish'
  const valid = actualVerdict === predicted.verdict || (actualVerdict === 'neutral' && predicted.verdict !== 'neutral')
  return { valid, predicted: predicted.verdict, probability: predicted.probability, actualVerdict }
}

const VERDICT_WORD: Record<Lang, Record<Verdict, string>> = {
  id: { hawkish: 'HAWKISH', dovish: 'DOVISH', neutral: 'NETRAL' },
  en: { hawkish: 'HAWKISH', dovish: 'DOVISH', neutral: 'NEUTRAL' },
}

export function describeEvaluation(event: CalendarEvent, ev: ReleaseEvaluation, lang: Lang): string {
  const w = VERDICT_WORD[lang]
  if (lang === 'en') {
    const surprise = ev.actualVerdict === 'neutral' ? 'in line with Cons' : `a ${w[ev.actualVerdict]} surprise`
    const newDir =
      ev.actualVerdict === 'hawkish'
        ? 'USD strengthens, XAU/USD likely pressured lower'
        : ev.actualVerdict === 'dovish'
          ? 'USD weakens, XAU/USD likely to rise'
          : 'no fresh directional impulse for XAU/USD'
    return ev.valid
      ? `Actual ${event.actual} vs Cons ${event.forecast} is ${surprise}, aligned with the pre-release ${w[ev.predicted]} ${ev.probability}% call: ${newDir}.`
      : `Actual ${event.actual} vs Cons ${event.forecast} is ${surprise}, opposite to the pre-release ${w[ev.predicted]} ${ev.probability}% call. New post-release direction: ${newDir}.`
  }
  const surprise = ev.actualVerdict === 'neutral' ? 'sesuai Cons' : `kejutan ${w[ev.actualVerdict]}`
  const newDir =
    ev.actualVerdict === 'hawkish'
      ? 'USD menguat, XAU/USD cenderung tertekan turun'
      : ev.actualVerdict === 'dovish'
        ? 'USD melemah, XAU/USD cenderung naik'
        : 'tidak ada dorongan arah baru untuk XAU/USD'
  return ev.valid
    ? `Aktual ${event.actual} vs Cons ${event.forecast} = ${surprise}, selaras dengan prediksi awal ${w[ev.predicted]} ${ev.probability}%: ${newDir}.`
    : `Aktual ${event.actual} vs Cons ${event.forecast} = ${surprise}, berlawanan dengan prediksi awal ${w[ev.predicted]} ${ev.probability}%. Arah baru pasca-rilis: ${newDir}.`
}

function joinList(items: string[], lang: Lang) {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} ${lang === 'en' ? 'and' : 'dan'} ${items[items.length - 1]}`
}

function describe(r: ScoredRow, lang: Lang): string {
  const cur = parseNumber(r.current) ?? 0
  const prev = parseNumber(r.previous) ?? 0
  if (lang === 'en') {
    const label = r.def.key === 'rate' ? 'the Fed funds rate' : r.def.labelEn
    if (cur === prev) return `${label} ${r.basis === 'Cons' ? 'is projected to hold' : 'held'} at ${r.current}`
    const move = cur > prev ? 'rise' : 'fall'
    if (r.basis === 'Cons') {
      if (r.def.key === 'rate') return `markets price a Fed ${cur > prev ? 'hike' : 'cut'} from ${r.previous} to ${r.current}`
      return `${label} is projected to ${move} from ${r.previous} to ${r.current}`
    }
    return `${label} ${cur > prev ? 'rose' : 'fell'} from ${r.previous} to ${r.current}`
  }
  const label = r.def.key === 'rate' ? 'suku bunga Fed' : r.def.label
  if (cur === prev) return `${label} ${r.basis === 'Cons' ? 'diproyeksikan tetap' : 'tetap'} di ${r.current}`
  const move = cur > prev ? 'naik' : 'turun'
  if (r.basis === 'Cons') {
    if (r.def.key === 'rate') return `pasar memproyeksikan ${cur > prev ? 'kenaikan' : 'pemangkasan'} suku bunga Fed dari ${r.previous} ke ${r.current}`
    return `${label} diproyeksikan ${move} dari ${r.previous} ke ${r.current}`
  }
  return `${label} ${move} dari ${r.previous} ke ${r.current}`
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function buildExplanation(rows: ScoredRow[], verdict: Verdict, lang: Lang = 'id'): string {
  const d = (r: ScoredRow) => describe(r, lang)
  const j = (items: string[]) => joinList(items, lang)
  const en = lang === 'en'
  if (!rows.length)
    return en
      ? 'Supporting indicator data is not yet available from this week’s calendar or the historical data bank.'
      : 'Data indikator pendukung belum tersedia dari kalender pekan ini maupun bank data historis.'
  const hawk = rows.filter((r) => r.direction === 'down')
  const dove = rows.filter((r) => r.direction === 'up')
  const flat = rows.filter((r) => r.direction === 'neutral')

  if (verdict === 'neutral') {
    const parts = [
      en
        ? `Momentum is split: ${hawk.length} hawkish vs ${dove.length} dovish indicators.`
        : `Momentum terbelah: ${hawk.length} indikator hawkish vs ${dove.length} indikator dovish.`,
    ]
    if (hawk.length) parts.push(`${en ? 'Hawkish side' : 'Sisi hawkish'}: ${j(hawk.map(d))}.`)
    if (dove.length) parts.push(`${en ? 'Dovish side' : 'Sisi dovish'}: ${j(dove.map(d))}.`)
    parts.push(
      en
        ? 'XAU/USD direction will be decided by the Actual vs Cons gap at the release second.'
        : 'Arah XAU/USD akan ditentukan oleh selisih Aktual terhadap Cons saat detik rilis.',
    )
    return parts.join(' ')
  }

  const lead = (verdict === 'hawkish' ? hawk : dove)[0]
  const support = (verdict === 'hawkish' ? hawk : dove).slice(1)
  const against = verdict === 'hawkish' ? dove : hawk
  if (!lead) {
    return en
      ? `Indicator momentum is flat; the ${verdict.toUpperCase()} bias comes from the surprise track record and DXY/US10Y flow.`
      : `Momentum indikator datar; bias ${verdict.toUpperCase()} berasal dari rekam jejak kejutan dan arus DXY/US10Y.`
  }
  const effect =
    verdict === 'hawkish'
      ? en
        ? 'so USD strengthens and XAU/USD tends to be pressured lower'
        : 'sehingga USD menguat dan XAU/USD cenderung tertekan turun'
      : en
        ? 'so USD weakens and XAU/USD tends to rise'
        : 'sehingga USD melemah dan XAU/USD cenderung naik'
  let text = capitalize(d(lead))
  if (support.length) text += `, ${en ? 'backed by' : 'didukung'} ${j(support.map(d))}`
  text += `, ${effect}.`
  if (against.length) {
    const brake =
      verdict === 'hawkish' ? (en ? 'may cushion the drop in' : 'bisa menahan penurunan') : en ? 'may cap the rise in' : 'bisa membatasi kenaikan'
    text += ` ${en ? 'Counterweight' : 'Penyeimbang'}: ${j(against.map(d))} ${brake} Gold.`
  }
  if (flat.length) text += ` ${en ? 'Neutral' : 'Netral'}: ${j(flat.map(d))}.`
  return text
}

export function buildTrigger(event: CalendarEvent) {
  const inverted = INVERTED_EVENT.test(event.title)
  const sides = { above: inverted ? ('BUY' as const) : ('SELL' as const), below: inverted ? ('SELL' as const) : ('BUY' as const), inverted }
  if (event.forecast.trim()) return { value: event.forecast.trim(), basis: 'Cons' as const, ...sides }
  if (event.previous.trim()) return { value: event.previous.trim(), basis: 'Seb.' as const, ...sides }
  return null
}
