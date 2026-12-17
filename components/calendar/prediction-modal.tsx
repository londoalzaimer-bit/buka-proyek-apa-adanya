'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { CalendarEvent, HistoryEvent, MacroSnapshot } from '@/lib/calendar-types'
import {
  buildExplanation,
  buildTrigger,
  historicalTrack,
  indicatorLabel,
  macroScore,
  scoreThreePillar,
  toScoredRows,
  type Direction,
  type IndicatorReading,
  type ReadingSource,
  type ReleaseEvaluation,
  type Verdict,
} from '@/lib/analysis'
import { displayTitle, t, type Dict, type Lang } from '@/lib/i18n'
import { ImpactBadge } from './impact-badge'
import { EvaluationBadge } from './evaluation-badge'
import { cn } from '@/lib/utils'

interface Props {
  event: CalendarEvent
  indicators: IndicatorReading[]
  history: HistoryEvent[]
  macro: MacroSnapshot | null
  evaluation: ReleaseEvaluation | null
  lang: Lang
  onClose: () => void
}

const VERDICT_CLASS: Record<Verdict, string> = {
  hawkish: 'bg-bear text-signal-foreground',
  dovish: 'bg-bull text-signal-ink',
  neutral: 'bg-warn text-signal-ink',
}
const DIRECTION_CLASS: Record<Direction, string> = { down: 'text-bear', up: 'text-bull', neutral: 'text-muted-foreground' }

function sourceLabel(src: ReadingSource, d: Dict, lang: Lang) {
  if (src.kind === 'weekActual') return d.weekActual(src.time)
  if (src.kind === 'weekCons') return d.weekCons
  const date = new Date(src.timestamp).toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  return d.historyAt(date)
}

function PillarRow({ label, value, detail }: { label: string; value: number | null; detail: string }) {
  const pct = value === null ? 0 : Math.round(Math.abs(value) * 100)
  const tone = value === null || Math.abs(value) < 0.05 ? 'bg-muted-foreground' : value > 0 ? 'bg-bear' : 'bg-bull'
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-muted-foreground">{detail}</span>
      </div>
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
        <div
          className={cn('absolute inset-y-0 rounded-full', tone)}
          style={value !== null && value < 0 ? { right: '50%', width: `${pct / 2}%` } : { left: '50%', width: `${pct / 2}%` }}
        />
      </div>
    </div>
  )
}

export function PredictionModal({ event, indicators, history, macro, evaluation, lang, onClose }: Props) {
  const d = t(lang)
  const [values, setValues] = useState(() => indicators.map((i) => i.current))
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const rows = useMemo(() => toScoredRows(indicators, values), [indicators, values])
  const track = useMemo(() => historicalTrack(event, history), [event, history])
  const macroValue = macroScore(macro)
  const result = scoreThreePillar(rows, track, macroValue)
  const { verdict, probability } = result
  const explanation = buildExplanation(rows, verdict, lang)
  const trigger = buildTrigger(event)
  const fmt = (n: number | null) => (n === null ? d.noData : `${n > 0 ? '+' : ''}${n.toFixed(2)}`)

  const macroDetail = [
    macro?.dxy ? `DXY ${macro.dxy.change > 0 ? '+' : ''}${macro.dxy.change.toFixed(2)}%` : null,
    macro?.us10y ? `US10Y ${macro.us10y.change > 0 ? '+' : ''}${macro.us10y.change.toFixed(1)}bp` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="prediction-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border bg-popover pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b px-4 pb-3 pt-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="text-[11px] font-medium uppercase tracking-widest text-primary">{d.modalKicker}</p>
            <h2 id="prediction-title" className="text-balance text-xl font-bold leading-tight">
              {displayTitle(event, lang)}
            </h2>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono">{event.timeWIB} WIB</span>
              <ImpactBadge impact={event.impact} lang={lang} />
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={d.close}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary hover:bg-accent"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto p-4">
          {evaluation && <EvaluationBadge event={event} evaluation={evaluation} lang={lang} />}

          <div role="status" className={cn('flex flex-col gap-2 rounded-lg px-4 py-3', VERDICT_CLASS[verdict])}>
            <p className="text-[11px] font-medium uppercase tracking-widest opacity-80">{d.biasProb}</p>
            <p className="text-pretty text-base font-bold leading-snug">
              <span className="font-mono text-2xl">{probability}%</span> {d.verdict[verdict]} ({d.effect[verdict]})
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/30" aria-hidden="true">
              <div className="h-full rounded-full bg-current" style={{ width: `${probability}%` }} />
            </div>
          </div>

          <section aria-labelledby="pillars-heading" className="flex flex-col gap-3 rounded-lg border bg-card p-4">
            <h3 id="pillars-heading" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {d.pillars}
            </h3>
            <PillarRow label={`50% · ${d.pillarMomentum}`} value={result.momentum} detail={fmt(result.momentum)} />
            <PillarRow
              label={`30% · ${d.pillarHistory}`}
              value={result.history}
              detail={track ? d.histSummary(track.hawkish, track.dovish, track.inline, track.samples) : d.noData}
            />
            <PillarRow label={`20% · ${d.pillarMacro}`} value={result.macro} detail={macroDetail || d.noData} />
          </section>

          <section aria-labelledby="analysis-heading" className="flex flex-col gap-3 rounded-lg border bg-card p-4">
            <h3 id="analysis-heading" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {d.analysisHeading}
            </h3>
            <p className="text-pretty text-sm leading-relaxed">{explanation}</p>
            <div className="rounded-md bg-background px-3 py-2.5 font-mono text-[13px] leading-relaxed">
              {trigger ? (
                <>
                  <span className="font-sans font-medium text-foreground">{d.trigger}</span>
                  <span>
                    {d.triggerActual} {'>'} {trigger.value} ={' '}
                    <b className={trigger.above === 'SELL' ? 'text-bear' : 'text-bull'}>{trigger.above} XAU/USD</b>
                  </span>
                  <span className="text-muted-foreground"> | </span>
                  <span>
                    {d.triggerActual} {'<'} {trigger.value} ={' '}
                    <b className={trigger.below === 'SELL' ? 'text-bear' : 'text-bull'}>{trigger.below} XAU/USD</b>
                  </span>
                  {(trigger.basis !== 'Cons' || trigger.inverted) && (
                    <p className="mt-1.5 font-sans text-xs text-muted-foreground">
                      {trigger.basis !== 'Cons' && d.triggerNoCons}
                      {trigger.inverted && d.triggerInverted}
                    </p>
                  )}
                </>
              ) : (
                <span className="font-sans text-sm">
                  <b>{d.trigger}</b> {d.triggerNone} <b className="text-bear">SELL XAU/USD</b>, {d.triggerNoneDove}{' '}
                  <b className="text-bull">BUY XAU/USD</b>.
                </span>
              )}
            </div>
          </section>

          {rows.length > 0 && (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-secondary text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-2 py-2 font-medium">
                      {d.thIndicator}
                    </th>
                    <th scope="col" className="px-2 py-2 font-medium">
                      {d.thPrev}
                    </th>
                    <th scope="col" className="px-2 py-2 font-medium">
                      {d.thCur}
                    </th>
                    <th scope="col" className="px-2 py-2 font-medium">
                      {d.thDir}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => {
                    const inputId = `ind-${row.def.key}`
                    return (
                      <tr key={row.def.key} className="border-t bg-card align-top">
                        <th scope="row" className="px-2 py-2.5 text-left font-normal">
                          <label htmlFor={inputId} className="block font-medium">
                            {indicatorLabel(row.def, lang)}
                            {row.isMain && <span className="ml-1 text-[10px] uppercase text-primary">{d.main}</span>}
                          </label>
                          <span className="block text-[11px] leading-snug text-muted-foreground">{sourceLabel(row.source, d, lang)}</span>
                        </th>
                        <td className="px-2 py-2.5 font-mono text-xs text-muted-foreground">{row.previous}</td>
                        <td className="px-2 py-2.5">
                          <span className="mb-0.5 block text-[10px] uppercase text-muted-foreground">
                            {row.basis === 'Ber.' ? d.actual : 'Cons'}
                          </span>
                          <input
                            id={inputId}
                            inputMode="decimal"
                            value={row.current}
                            onChange={(e) => setValues((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))}
                            className="w-16 rounded-md border border-input bg-background px-2 py-1 font-mono text-base focus:border-primary focus:outline-none sm:text-sm"
                          />
                        </td>
                        <td className={cn('px-2 py-2.5 text-xs font-medium', DIRECTION_CLASS[row.direction])}>{d.direction[row.direction]}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-pretty text-[11px] leading-relaxed text-muted-foreground">{d.disclaimer}</p>
        </div>
      </div>
    </div>
  )
}
