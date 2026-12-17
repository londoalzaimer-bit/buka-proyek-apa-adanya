import { pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'

export const pushSubscriptions = pgTable('push_subscriptions', {
  endpoint: text('endpoint').primaryKey(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  lang: text('lang').notNull().default('id'),
  impacts: text('impacts').notNull().default('High,Medium,Low'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const pushLog = pgTable(
  'push_log',
  {
    eventKey: text('event_key').notNull(),
    kind: text('kind').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.eventKey, t.kind] })],
)

export const appConfig = pgTable('app_config', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

export const eventSnapshots = pgTable('event_snapshots', {
  eventKey: text('event_key').primaryKey(),
  previous: text('previous').notNull().default(''),
  actual: text('actual').notNull().default(''),
  originalPrevious: text('original_previous').notNull().default(''),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})
