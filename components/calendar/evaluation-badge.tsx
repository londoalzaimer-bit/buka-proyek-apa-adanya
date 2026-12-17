import type { CalendarEvent } from '@/lib/calendar-types'
import { describeEvaluation, type ReleaseEvaluation } from '@/lib/analysis'
import { t, type Lang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function EvaluationBadge({ event, evaluation, lang }: { event: CalendarEvent; evaluation: ReleaseEvaluation; lang: Lang }) {
  const d = t(lang)
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col gap-1.5 rounded-md px-3 py-2.5',
        evaluation.valid ? 'bg-bull text-signal-ink' : 'bg-bear text-signal-foreground',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-lg font-bold tracking-wide">{evaluation.valid ? d.valid : d.invalid}</span>
        <span className="text-[11px] font-medium uppercase tracking-widest opacity-80">{d.evalHeading}</span>
      </div>
      <p className="text-pretty text-[13px] leading-relaxed">{describeEvaluation(event, evaluation, lang)}</p>
    </div>
  )
}
