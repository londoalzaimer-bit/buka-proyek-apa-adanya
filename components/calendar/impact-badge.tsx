import type { Impact } from '@/lib/calendar-types'
import { t, type Lang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const STYLES: Record<Impact, string> = {
  High: 'bg-bear/15 text-bear ring-bear/40',
  Medium: 'bg-warn/15 text-warn ring-warn/40',
  Low: 'bg-muted text-muted-foreground ring-border',
  Holiday: 'bg-muted text-muted-foreground ring-border',
}

export function ImpactBadge({ impact, lang = 'id' }: { impact: Impact; lang?: Lang }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide ring-1 ring-inset',
        STYLES[impact],
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {t(lang).impactLabel[impact]}
    </span>
  )
}
