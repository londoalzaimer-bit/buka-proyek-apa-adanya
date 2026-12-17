import { NextResponse } from 'next/server'
import { db, hasDatabaseUrl } from '@/lib/db'
import { pushLog, pushSubscriptions } from '@/lib/db/schema'
import { getCalendar } from '@/lib/calendar-data'
import { evaluateRelease, predictPreRelease } from '@/lib/analysis'
import { sendPush, type PushPayload } from '@/lib/push'
import { releaseMessage, reminderMessage } from '@/lib/notify-text'
import { isLang, type Lang } from '@/lib/i18n'
import type { CalendarEvent } from '@/lib/calendar-types'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MIN = 60_000
const RELEASE_LOOKBACK = 30 * MIN

type Job = { event: CalendarEvent; kind: 'r15' | 'r5' | 'rel' }

function dueJobs(events: CalendarEvent[], now: number): Job[] {
  const jobs: Job[] = []
  for (const e of events) {
    if (e.impact === 'Holiday') continue
    const diff = e.timestamp - now
    if (diff > 5 * MIN && diff <= 15 * MIN) jobs.push({ event: e, kind: 'r15' })
    else if (diff > 0 && diff <= 5 * MIN) jobs.push({ event: e, kind: 'r5' })
    else if (diff <= 0 && -diff <= RELEASE_LOOKBACK && e.actual.trim()) jobs.push({ event: e, kind: 'rel' })
  }
  return jobs
}

/** Claims a (event, kind) slot atomically so overlapping cron runs never double-send. */
async function claim(job: Job) {
  const rows = await db
    .insert(pushLog)
    .values({ eventKey: job.event.key, kind: job.kind })
    .onConflictDoNothing()
    .returning({ k: pushLog.eventKey })
  return rows.length > 0
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return NextResponse.json({ error: 'Cron is not configured' }, { status: 503 })
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!hasDatabaseUrl) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 })

  const now = Date.now()
  const calendar = await getCalendar({ fresh: true })
  const jobs = dueJobs(calendar.events, now)
  if (!jobs.length) return NextResponse.json({ sent: 0, jobs: 0 })

  const subs = await db.select().from(pushSubscriptions)
  let sent = 0
  for (const job of jobs) {
    if (!(await claim(job))) continue
    const evaluation =
      job.kind === 'rel'
        ? evaluateRelease(job.event, predictPreRelease(job.event, calendar.events, calendar.history, calendar.macro))
        : null
    const cache = new Map<Lang, PushPayload>()
    const targets = subs.filter((s) => s.impacts.split(',').includes(job.event.impact))
    const results = await Promise.all(
      targets.map((s) => {
        const lang: Lang = isLang(s.lang) ? s.lang : 'id'
        let payload = cache.get(lang)
        if (!payload) {
          payload = job.kind === 'rel' ? releaseMessage(job.event, evaluation, lang) : reminderMessage(job.event, job.kind, lang)
          cache.set(lang, payload)
        }
        return sendPush(s, payload)
      }),
    )
    sent += results.filter(Boolean).length
  }
  return NextResponse.json({ sent, jobs: jobs.length })
}
