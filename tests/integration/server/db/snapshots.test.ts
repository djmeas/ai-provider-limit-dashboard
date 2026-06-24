import { describe, it, expect, beforeEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { eq, desc } from 'drizzle-orm'
import { providerSettings, usageSnapshots } from '../../../../server/db/schema'

let db: ReturnType<typeof drizzle>

beforeEach(async () => {
  const sqlite = new Database(':memory:')
  db = drizzle(sqlite)
  sqlite.exec(`
    CREATE TABLE provider_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_key TEXT NOT NULL UNIQUE,
      enabled INTEGER NOT NULL DEFAULT 0,
      display_name TEXT,
      credentials TEXT NOT NULL,
      credentials_kind TEXT,
      threshold_yellow REAL NOT NULL DEFAULT 25,
      threshold_red REAL NOT NULL DEFAULT 10,
      poll_interval_seconds INTEGER NOT NULL DEFAULT 300,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE usage_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_key TEXT NOT NULL,
      fetched_at INTEGER NOT NULL,
      usage_percent REAL NOT NULL,
      reset_at INTEGER,
      window_description TEXT,
      raw_response TEXT,
      error TEXT
    );
    CREATE INDEX provider_fetched_idx ON usage_snapshots(provider_key, fetched_at);
  `)
})

describe('usage_snapshots', () => {
  it('inserts and queries the latest snapshot per provider', async () => {
    const now = Date.now()
    await db.insert(usageSnapshots).values([
      { providerKey: 'anthropic', fetchedAt: now - 60_000, usagePercent: 12, rawResponse: null, error: null },
      { providerKey: 'anthropic', fetchedAt: now,        usagePercent: 18, rawResponse: null, error: null },
      { providerKey: 'openai',    fetchedAt: now,        usagePercent: 42, rawResponse: null, error: null }
    ])

    const latest = await db.select().from(usageSnapshots)
      .where(eq(usageSnapshots.providerKey, 'anthropic'))
      .orderBy(desc(usageSnapshots.fetchedAt))
      .limit(1)

    expect(latest[0]?.usagePercent).toBe(18)
  })
})

describe('provider_settings', () => {
  it('inserts and reads back by providerKey', async () => {
    const now = Date.now()
    await db.insert(providerSettings).values({
      providerKey: 'anthropic',
      enabled: true,
      credentials: 'encrypted-blob',
      createdAt: now,
      updatedAt: now
    })

    const rows = await db.select().from(providerSettings).where(eq(providerSettings.providerKey, 'anthropic'))
    expect(rows[0]?.enabled).toBe(true)
    expect(rows[0]?.thresholdYellow).toBe(25)
  })
})
