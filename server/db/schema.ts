import { sql } from 'drizzle-orm'
import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core'

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  isAdmin: integer('is_admin', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`)
})

export const providerSettings = sqliteTable('provider_settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  providerKey: text('provider_key').notNull().unique(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false),
  displayName: text('display_name'),
  credentials: text('credentials').notNull(),
  credentialsKind: text('credentials_kind'),
  thresholdYellow: real('threshold_yellow').notNull().default(25),
  thresholdRed: real('threshold_red').notNull().default(10),
  pollIntervalSeconds: integer('poll_interval_seconds').notNull().default(300),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
})

export const usageSnapshots = sqliteTable('usage_snapshots', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  providerKey: text('provider_key').notNull(),
  fetchedAt: integer('fetched_at').notNull(),
  usagePercent: real('usage_percent').notNull(),
  resetAt: integer('reset_at'),
  windowDescription: text('window_description'),
  rawResponse: text('raw_response'),
  error: text('error')
}, (table) => ({
  providerFetchedIdx: index('provider_fetched_idx').on(table.providerKey, table.fetchedAt)
}))

export type ProviderSetting = typeof providerSettings.$inferSelect
export type NewProviderSetting = typeof providerSettings.$inferInsert
export type UsageSnapshot = typeof usageSnapshots.$inferSelect
export type NewUsageSnapshot = typeof usageSnapshots.$inferInsert
