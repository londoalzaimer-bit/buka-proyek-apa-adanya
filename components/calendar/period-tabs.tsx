'use client'

import { t, type Lang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export type Period = 'yesterday' | 'today' | 'tomorrow' | 'thisWeek' | 'nextWeek'

const PERIOD_IDS: Period[] = ['yesterday', 'today', 'tomorrow', 'thisWeek', 'nextWeek']

export function PeriodTabs({ value, onChange, lang }: { value: Period; onChange: (p: Period) => void; lang: Lang }) {
  const d = t(lang)
  return (
    <nav aria-label={d.periodNav} className="bg-bar">
      <div role="tablist" className="flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {PERIOD_IDS.map((id) => {
          const active = id === value
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(id)}
              className={cn(
                'shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-[13px] font-medium tracking-wide transition-colors',
                active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {d.periods[id]}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
