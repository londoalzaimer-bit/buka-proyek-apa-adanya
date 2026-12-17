import * as webPush from 'web-push'
import { eq, inArray } from 'drizzle-orm'
import { db, hasDatabaseUrl } from './db'
import { appConfig, pushSubscriptions } from './db/schema'

const VAPID_SUBJECT = 'mailto:notifications@xau-kalender.app'
let cached: { publicKey: string; privateKey: string } | null = null

/** VAPID keys are generated once server-side and persisted, so subscriptions survive redeploys. */
export async function getVapidKeys() {
  if (!hasDatabaseUrl) throw new Error('Database is not configured')
  if (cached) return cached
  const read = async () => {
    const rows = await db.select().from(appConfig).where(inArray(appConfig.key, ['vapid_public', 'vapid_private']))
    const map = new Map(rows.map((r) => [r.key, r.value]))
    const publicKey = map.get('vapid_public')
    const privateKey = map.get('vapid_private')
    return publicKey && privateKey ? { publicKey, privateKey } : null
  }
  let keys = await read()
  if (!keys) {
    const generated = webPush.generateVAPIDKeys()
    await db
      .insert(appConfig)
      .values([
        { key: 'vapid_public', value: generated.publicKey },
        { key: 'vapid_private', value: generated.privateKey },
      ])
      .onConflictDoNothing()
    keys = await read()
  }
  if (!keys) throw new Error('VAPID keys unavailable')
  cached = keys
  return keys
}

export interface PushPayload {
  title: string
  body: string
  tag: string
  url?: string
}

type Sub = typeof pushSubscriptions.$inferSelect

/** Returns false when the subscription is gone (404/410) and has been removed. */
export async function sendPush(sub: Sub, payload: PushPayload): Promise<boolean> {
  const { publicKey, privateKey } = await getVapidKeys()
  try {
    await webPush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { vapidDetails: { subject: VAPID_SUBJECT, publicKey, privateKey }, TTL: 600, urgency: 'high' },
    )
    return true
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 404 || status === 410) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, sub.endpoint))
      return false
    }
    console.log('[v0] Push send failed:', status, (error as Error).message)
    return false
  }
}
