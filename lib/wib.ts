const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const pad = (n: number) => String(n).padStart(2, '0')

function shifted(ts: number) {
  return new Date(ts + WIB_OFFSET_MS)
}

export function wibDateKey(ts: number) {
  const d = shifted(ts)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

export function wibTime(ts: number) {
  const d = shifted(ts)
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

function keyToUtcMidnight(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export function addDaysToKey(key: string, days: number) {
  const d = new Date(keyToUtcMidnight(key) + days * DAY_MS)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

export function dayOfWeekFromKey(key: string) {
  return new Date(keyToUtcMidnight(key)).getUTCDay()
}

const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function formatGroupLabel(key: string, lang: 'id' | 'en' = 'id') {
  const d = new Date(keyToUtcMidnight(key))
  const day = (lang === 'en' ? DAYS_EN : HARI)[d.getUTCDay()]
  return `${day}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`
}

export function weekKeys(todayKey: string, weekOffset: number) {
  const start = addDaysToKey(todayKey, -dayOfWeekFromKey(todayKey) + weekOffset * 7)
  return Array.from({ length: 7 }, (_, i) => addDaysToKey(start, i))
}

export function formatCountdown(targetTs: number, nowTs: number, lang: 'id' | 'en' = 'id') {
  const diff = targetTs - nowTs
  if (diff <= 0) return null
  const u = lang === 'en' ? { d: 'd', h: 'h', s: 's' } : { d: 'h', h: 'j', s: 'd' }
  const totalMin = Math.floor(diff / 60000)
  const days = Math.floor(totalMin / 1440)
  const hours = Math.floor((totalMin % 1440) / 60)
  const mins = totalMin % 60
  if (days > 0) return `${days}${u.d} ${hours}${u.h} ${mins}m`
  if (hours > 0) return `${hours}${u.h} ${mins}m`
  const secs = Math.floor((diff % 60000) / 1000)
  return `${mins}m ${pad(secs)}${u.s}`
}

const RELEASE_WINDOW_BEFORE = 5 * 60 * 1000
const RELEASE_WINDOW_AFTER = 10 * 60 * 1000

export function inReleaseWindow(events: Array<{ timestamp: number; impact: string }>, now: number) {
  return events.some(
    (e) => e.impact !== 'Holiday' && now >= e.timestamp - RELEASE_WINDOW_BEFORE && now <= e.timestamp + RELEASE_WINDOW_AFTER,
  )
}
