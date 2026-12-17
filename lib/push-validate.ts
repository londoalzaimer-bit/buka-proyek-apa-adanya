import { isLang, type Lang } from './i18n'

const IMPACTS = ['High', 'Medium', 'Low'] as const

export function parseEndpoint(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 1024) return null
  try {
    return new URL(v).protocol === 'https:' ? v : null
  } catch {
    return null
  }
}

const isKey = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 256 && /^[A-Za-z0-9_\-=+/]+$/.test(v)

export function parseSubscribeBody(body: unknown) {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>
  const sub = b.subscription as Record<string, unknown> | undefined
  const keys = sub?.keys as Record<string, unknown> | undefined
  const endpoint = parseEndpoint(sub?.endpoint)
  if (!endpoint || !isKey(keys?.p256dh) || !isKey(keys?.auth)) return null
  const lang: Lang = isLang(b.lang) ? b.lang : 'id'
  const impacts = Array.isArray(b.impacts) ? IMPACTS.filter((i) => (b.impacts as unknown[]).includes(i)) : [...IMPACTS]
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth, lang, impacts: impacts.join(',') }
}
