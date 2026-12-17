'use client'

import type { CalendarEvent } from '@/lib/calendar-types'
import type { ReleaseEvaluation } from '@/lib/analysis'
import { formatCountdown } from '@/lib/wib'
import { displayTitle, t, type Lang } from '@/lib/i18n'
import { ImpactBadge } from './impact-badge'
import { EvaluationBadge } from './evaluation-badge'
import { cn } from '@/lib/utils'

interface Props {
  event: CalendarEvent
  now: number
  lang: Lang
  evaluation: ReleaseEvaluation | null
  onOpen: (event: CalendarEvent) => void
}

function Stat({ label, value, emphasize, note }: { label: string; value: string; emphasize?: boolean; note?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className={cn('truncate font-mono text-sm', emphasize ? 'font-medium text-foreground' : 'text-foreground/80')}>
        {value || '–'}
      </span>
      {note && <span className="truncate font-mono text-[10px] text-warn">{note}</span>}
    </div>
  )
}

export function EventCard({ event, now, lang, evaluation, onOpen }: Props) {
  const d = t(lang)
  const countdown = formatCountdown(event.timestamp, now, lang)
  const soon = countdown !== null && event.timestamp - now < 60 * 60 * 1000
  const title = displayTitle(event, lang)

  return (
    <article
      onClick={() => onOpen(event)}
      className="flex cursor-pointer flex-col gap-3 border-b border-border bg-card px-4 py-3 transition-colors hover:bg-secondary/60"
    >
      <div className="flex gap-3">
        <div className="flex w-16 shrink-0 flex-col gap-0.5">
          <span className="font-mono text-base font-medium">{event.timeWIB}</span>
          <span className="text-[10px] text-muted-foreground">WIB</span>
          <span className={cn('font-mono text-[11px]', soon ? 'text-warn' : 'text-muted-foreground')}>{countdown ?? d.released}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-pretty text-[15px] font-medium leading-snug">{title}</h3>
            <ImpactBadge impact={event.impact} lang={lang} />
          </div>
          {lang === 'id' && event.titleId !== event.title && <p className="text-xs text-muted-foreground">{event.title}</p>}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 rounded-md bg-background/60 px-3 py-2">
        <Stat label={d.actual} value={event.actual} emphasize />
        <Stat label={d.cons} value={event.forecast} />
        <Stat label={d.prev} value={event.previous} note={event.revisedFrom ? `${d.revisedFrom} ${event.revisedFrom}` : undefined} />
      </div>

      {evaluation && <EvaluationBadge event={event} evaluation={evaluation} lang={lang} />}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onOpen(event)
        }}
        className="flex items-center justify-between rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/20"
      >
        <span>{d.predictBtn}</span>
        <span className="sr-only">
          {d.predictFor} {title}
        </span>
      </button>
    </article>
  )
}
