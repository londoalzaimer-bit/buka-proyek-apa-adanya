import type { CalendarEvent } from './calendar-types'
import type { ReleaseEvaluation } from './analysis'
import { describeEvaluation } from './analysis'
import { displayTitle, t, type Lang } from './i18n'
import type { PushPayload } from './push'

export type ReminderKind = 'r15' | 'r5'

export function reminderMessage(e: CalendarEvent, kind: ReminderKind, lang: Lang): PushPayload {
  const mins = kind === 'r15' ? 15 : 5
  const title = displayTitle(e, lang)
  const impact = t(lang).impactLabel[e.impact]
  return {
    title: lang === 'en' ? `${mins} min to release · ${impact}` : `${mins} menit lagi rilis · ${impact}`,
    body:
      lang === 'en'
        ? `${title} at ${e.timeWIB} WIB. Cons ${e.forecast || '-'} · Prev. ${e.previous || '-'}`
        : `${title} pukul ${e.timeWIB} WIB. Cons ${e.forecast || '-'} · Seb. ${e.previous || '-'}`,
    tag: `${e.key}-${kind}`,
    url: '/',
  }
}

export function releaseMessage(e: CalendarEvent, ev: ReleaseEvaluation | null, lang: Lang): PushPayload {
  const d = t(lang)
  const title = displayTitle(e, lang)
  const status = ev ? (ev.valid ? d.valid : d.invalid) : ''
  return {
    title: `${status ? `${status} · ` : ''}${title}`,
    body: ev
      ? describeEvaluation(e, ev, lang)
      : `${d.actual} ${e.actual} · ${d.cons} ${e.forecast || '-'} · ${d.prev} ${e.previous || '-'}`,
    tag: `${e.key}-rel`,
    url: '/',
  }
}

export function testMessage(lang: Lang): PushPayload {
  return lang === 'en'
    ? { title: 'XAU Calendar · Test', body: 'Notifications are active. You will get release reminders and VALID/INVALID results.', tag: 'test', url: '/' }
    : { title: 'XAU Kalender · Tes', body: 'Notifikasi aktif. Anda akan menerima pengingat rilis dan hasil VALID/INVALID.', tag: 'test', url: '/' }
}
