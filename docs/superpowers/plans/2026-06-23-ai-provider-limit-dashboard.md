# AI Provider Limit Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 7" 1280×720 FF6-style dashboard that shows AI provider rate-limit usage across all enabled providers simultaneously, pulling data from each provider's API (or, where no API exists, scraping their logged-in console pages) with auto-polling + manual refresh.

**Architecture:** Per-provider fetcher modules conforming to a shared `ProviderFetcher` interface; a single Nuxt server plugin runs a 5-minute polling scheduler that calls each enabled fetcher and persists `NormalizedSnapshot`s to SQLite. Thin API endpoints expose the latest + history. Frontend is a Nuxt page-driven SPA with Vue 3 SFCs styled to look like an SNES status screen.

**Tech Stack:** Nuxt 4, Drizzle ORM + SQLite, Tailwind CSS, Vue 3 (Composition API, `<script setup>`), TypeScript, Vitest + `@nuxt/test-utils` + Playwright, native `fetch`, Node `crypto` (AES-256-GCM), `@nuxt/fonts` (Press Start 2P).

## Global Constraints

- **Node:** 20+ (uses native `fetch`, `crypto.subtle`)
- **Pinia is NOT used** — state via Nuxt `useState` + server module memory cache
- **Auth removed:** no `nuxt-auth-utils`, no login/register pages, no `auth.ts`/`guest.ts` middleware
- **Env vars:** `NUXT_ENCRYPTION_KEY` (32+ chars, required). Old `NUXT_SESSION_PASSWORD` removed.
- **Viewport:** locked to 1280×720; `image-rendering: pixelated` everywhere; integer pixel scaling only
- **Font:** Press Start 2P self-hosted via `@nuxt/fonts`
- **Palette CSS vars** (in `app/assets/css/palette.css`):
  - `--bg-deep: #1a2540`
  - `--bg-mid: #2a3a5e`
  - `--trim-gold: #d8b54a`
  - `--trim-gold-dark: #8a6f24`
  - `--bar-ok: #4ac060`
  - `--bar-warn: #e8c040`
  - `--bar-crit: #d04040`
  - `--text-primary: #f4ecd4`
  - `--text-muted: #9a92a8`
- **Thresholds (defaults):** yellow at `<25%` remaining, red at `<10%`
- **Polling:** 5-min default, stagger 1.2s between providers
- **No raw credentials in logs** — log counts/lengths only
- **Frequent commits** — every TDD cycle is its own commit

---

<!-- CONTINUE_HERE -->

## Task 1: Bootstrap — deps, config, remove auth, env, fonts

**Files:**
- Modify: `package.json`
- Modify: `nuxt.config.ts`
- Modify: `.env.example`
- Delete: `app/middleware/auth.ts`
- Delete: `app/middleware/guest.ts`
- Delete: `app/pages/login.vue`
- Delete: `app/pages/register.vue`
- Modify: `app/pages/index.vue` (replace with redirect)
- Modify: `app/app.vue`
- Create: `app/assets/css/pixel.css`

**Interfaces:** None (bootstrap).

- [ ] **Step 1: Update package.json deps and scripts**

```json
{
  "name": "ai-provider-limit-dashboard",
  "type": "module",
  "private": true,
  "scripts": {
    "build": "nuxt build",
    "dev": "nuxt dev",
    "generate": "nuxt generate",
    "preview": "nuxt preview",
    "postinstall": "nuxt prepare",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:prepare": "node scripts/ensure-data-dir.mjs",
    "predb:migrate": "npm run db:prepare",
    "predev": "npm run db:prepare",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "typecheck": "nuxt typecheck"
  },
  "dependencies": {
    "@nuxt/fonts": "^0.10.2",
    "@nuxtjs/tailwindcss": "^6.14.0",
    "better-sqlite3": "^12.8.0",
    "drizzle-orm": "^0.45.1",
    "nuxt": "^4.4.2",
    "vue": "^3.5.30",
    "vue-router": "^5.0.3",
    "zod": "^4.3.6"
  },
  "devDependencies": {
    "@nuxt/test-utils": "^3.15.4",
    "@playwright/test": "^1.49.1",
    "@types/better-sqlite3": "^7.6.13",
    "drizzle-kit": "^0.31.9",
    "happy-dom": "^15.11.7",
    "vitest": "^2.1.8"
  }
}
```

- [ ] **Step 2: Install deps**

Run: `npm install`
Expected: installs cleanly.

- [ ] **Step 3: Update nuxt.config.ts**

```ts
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxt/fonts', '@nuxtjs/tailwindcss'],
  css: ['~/assets/css/pixel.css', '~/assets/css/palette.css', '~/assets/css/animations.css'],
  fonts: {
    families: [
      { name: 'Press Start 2P', provider: 'google', weights: [400] }
    ]
  },
  app: {
    head: {
      title: 'AI Limits',
      meta: [{ name: 'viewport', content: 'width=1280, initial-scale=1' }]
    }
  },
  nitro: {
    plugins: ['~/server/plugins/polling.ts']
  },
  runtimeConfig: {
    encryptionKey: process.env.NUXT_ENCRYPTION_KEY ?? ''
  }
})
```

- [ ] **Step 4: Replace .env.example**

```
NUXT_ENCRYPTION_KEY=replace-with-32-or-more-character-random-string
```

- [ ] **Step 5: Delete auth files**

Run:
```bash
rm app/middleware/auth.ts app/middleware/guest.ts app/pages/login.vue app/pages/register.vue
```

- [ ] **Step 6: Replace app/pages/index.vue with redirect**

```vue
<script setup lang="ts">
await navigateTo('/dashboard', { replace: true })
</script>

<template>
  <div />
</template>
```

- [ ] **Step 7: Update app/app.vue**

```vue
<script setup lang="ts">
useHead({
  htmlAttrs: { lang: 'en' },
  bodyAttrs: { class: 'font-pixel' }
})
</script>

<template>
  <div class="viewport">
    <NuxtPage />
  </div>
</template>

<style scoped>
.viewport {
  width: 1280px;
  height: 720px;
  overflow: hidden;
  margin: 0 auto;
  background: var(--bg-deep);
  color: var(--text-primary);
}
</style>
```

- [ ] **Step 8: Create app/assets/css/pixel.css**

```css
html, body {
  margin: 0;
  padding: 0;
  background: #000;
  font-family: 'Press Start 2P', monospace;
  font-size: 12px;
  line-height: 1.4;
  -webkit-font-smoothing: none;
  font-smooth: never;
  text-rendering: geometricPrecision;
}

* {
  image-rendering: pixelated;
  image-rendering: -moz-crisp-edges;
  image-rendering: crisp-edges;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "Bootstrap dashboard: remove auth, add @nuxt/fonts, pixel CSS"
```

---

## Task 2: Schema — provider_settings + usage_snapshots + migrations

**Files:**
- Modify: `server/db/schema.ts`
- Create: `vitest.config.ts`
- Create: `tests/integration/server/db/snapshots.test.ts`

**Interfaces:**
- Produces tables: `provider_settings`, `usage_snapshots`
- Produces Drizzle types: `ProviderSetting`, `NewProviderSetting`, `UsageSnapshot`, `NewUsageSnapshot`

- [ ] **Step 1: Add vitest config**

Create `vitest.config.ts`:

```ts
import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**']
  }
})
```

- [ ] **Step 2: Update server/db/schema.ts**

Append to existing `server/db/schema.ts`:

```ts
import { sqliteTable, integer, text, real, index } from 'drizzle-orm/sqlite-core'

export const providerSettings = sqliteTable('provider_settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  providerKey: text('provider_key').notNull().unique(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false),
  displayName: text('display_name'),
  credentials: text('credentials').notNull(),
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
```

- [ ] **Step 3: Write the failing test**

Create `tests/integration/server/db/snapshots.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { eq, desc } from 'drizzle-orm'
import { providerSettings, usageSnapshots } from '../../../server/db/schema'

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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/integration/server/db/snapshots.test.ts`
Expected: PASS.

- [ ] **Step 5: Generate real Drizzle migrations**

Run: `npm run db:generate`
Expected: creates `server/db/migrations/0001_<timestamp>.sql`.

- [ ] **Step 6: Apply migrations to local DB**

Run: `npm run db:migrate`
Expected: exits 0; creates `.data/dashboard.sqlite`.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Add provider_settings + usage_snapshots schema, vitest config"
```

---

## Task 3: Encryption utility

**Files:**
- Create: `server/utils/encrypt.ts`
- Create: `tests/unit/server/utils/encrypt.test.ts`

**Interfaces:**
- Produces: `encryptCredentials(plaintext: string, passphrase: string): string`, `decryptCredentials(payload: string, passphrase: string): string`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/utils/encrypt.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { encryptCredentials, decryptCredentials } from '../../../../server/utils/encrypt'

describe('encryptCredentials', () => {
  it('round-trips arbitrary text', () => {
    const plaintext = 'sk-ant-oat01-abc123-very-secret-string'
    const ciphertext = encryptCredentials(plaintext, 'a'.repeat(32))
    expect(ciphertext).not.toContain(plaintext)
    expect(decryptCredentials(ciphertext, 'a'.repeat(32))).toBe(plaintext)
  })

  it('produces different ciphertext each call (random IV + salt)', () => {
    const key = 'b'.repeat(32)
    const a = encryptCredentials('same plaintext', key)
    const b2 = encryptCredentials('same plaintext', key)
    expect(a).not.toBe(b2)
  })

  it('throws on tampered ciphertext', () => {
    const key = 'c'.repeat(32)
    const ct = encryptCredentials('hello', key)
    const tampered = ct.slice(0, -2) + 'AA'
    expect(() => decryptCredentials(tampered, key)).toThrow()
  })

  it('throws on wrong key', () => {
    const ct = encryptCredentials('hello', 'd'.repeat(32))
    expect(() => decryptCredentials(ct, 'e'.repeat(32))).toThrow()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/utils/encrypt.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement server/utils/encrypt.ts**

```ts
import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from 'node:crypto'

const ALGO = 'aes-256-gcm'
const KEY_LEN = 32
const IV_LEN = 12
const SALT_LEN = 16
const ITERATIONS = 100_000

function deriveKey(passphrase: string, salt: Buffer): Buffer {
  return pbkdf2Sync(passphrase, salt, ITERATIONS, KEY_LEN, 'sha256')
}

export function encryptCredentials(plaintext: string, passphrase: string): string {
  if (!passphrase || passphrase.length < 32) {
    throw new Error('encryption passphrase must be at least 32 characters')
  }
  const salt = randomBytes(SALT_LEN)
  const iv = randomBytes(IV_LEN)
  const key = deriveKey(passphrase, salt)
  const cipher = createCipheriv(ALGO, key, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [
    iv.toString('base64'),
    salt.toString('base64'),
    ciphertext.toString('base64'),
    tag.toString('base64')
  ].join(':')
}

export function decryptCredentials(payload: string, passphrase: string): string {
  if (!passphrase || passphrase.length < 32) {
    throw new Error('encryption passphrase must be at least 32 characters')
  }
  const parts = payload.split(':')
  if (parts.length !== 4) throw new Error('malformed encrypted payload')
  const [ivB64, saltB64, ctB64, tagB64] = parts
  const iv = Buffer.from(ivB64, 'base64')
  const salt = Buffer.from(saltB64, 'base64')
  const ciphertext = Buffer.from(ctB64, 'base64')
  const tag = Buffer.from(tagB64, 'base64')
  const key = deriveKey(passphrase, salt)
  const decipher = createDecipheriv(ALGO, key, iv)
  decipher.setAuthTag(tag)
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  return plaintext.toString('utf8')
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/utils/encrypt.test.ts`
Expected: PASS — all 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add server/utils/encrypt.ts tests/unit/server/utils/encrypt.test.ts
git commit -m "Add AES-256-GCM credential encryption utility"
```

---

## Task 4: Provider base interface + snapshot normalization

**Files:**
- Create: `server/providers/base.ts`
- Create: `tests/unit/server/providers/base.test.ts`

**Interfaces:**
- Produces types: `ProviderKey`, `ProviderCredentials`, `NormalizedSnapshot`, `ProviderFetcher`, `WindowCandidate`
- Produces function: `selectHeadline(windows): WindowCandidate`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/base.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { selectHeadline } from '../../../../server/providers/base'

describe('selectHeadline', () => {
  it('returns the highest-percent window as headline', () => {
    const out = selectHeadline([
      { percent: 30, label: '5h rolling' },
      { percent: 60, label: 'weekly' },
      { percent: 12, label: 'RPM' }
    ])
    expect(out.percent).toBe(60)
    expect(out.label).toBe('weekly')
  })

  it('prefers the longer window label on a tie', () => {
    const out = selectHeadline([
      { percent: 50, label: '5h rolling' },
      { percent: 50, label: 'weekly' },
      { percent: 50, label: 'RPM' }
    ])
    expect(out.label).toBe('weekly')
  })

  it('returns percent=0 and label=null when no windows provided', () => {
    const out = selectHeadline([])
    expect(out.percent).toBe(0)
    expect(out.label).toBeNull()
  })

  it('clamps percent to 0..100', () => {
    const out = selectHeadline([{ percent: 150, label: '5h rolling' }])
    expect(out.percent).toBe(100)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/base.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/base.ts**

```ts
export type ProviderKey = 'anthropic' | 'openai' | 'google' | 'ollama-cloud' | 'minimax'

export interface ApiKeyCredentials {
  kind: 'api-key'
  apiKey: string
  baseUrl?: string
}

export interface CookieCredentials {
  kind: 'cookie'
  cookieHeader: string
}

export type ProviderCredentials = ApiKeyCredentials | CookieCredentials

export interface NormalizedSnapshot {
  providerKey: ProviderKey
  fetchedAt: number
  usagePercent: number
  resetAt: number | null
  windowDescription: string | null
  rawResponse: unknown
  error: string | null
}

export interface ProviderFetcher {
  key: ProviderKey
  displayName: string
  fetch(credentials: ProviderCredentials): Promise<NormalizedSnapshot>
  validateCredentials(credentials: ProviderCredentials): Promise<{ ok: boolean; reason?: string }>
}

const WINDOW_PRIORITY: Record<string, number> = {
  weekly: 3,
  '7-day': 3,
  '7d': 3,
  'weekly (sonnet)': 3,
  'weekly (opus)': 3,
  '5h rolling': 2,
  '5h': 2,
  'Weekly usage': 2,
  'Session usage': 2,
  'Hourly usage': 2,
  ITPM: 1,
  OTPM: 1,
  'ITPM+OTPM': 1,
  RPM: 1,
  TPM: 1,
  RPD: 1
}

export interface WindowCandidate {
  percent: number
  label: string | null
}

export function selectHeadline(windows: WindowCandidate[]): WindowCandidate {
  if (windows.length === 0) return { percent: 0, label: null }
  const clamped = windows.map((w) => ({
    percent: Math.max(0, Math.min(100, w.percent)),
    label: w.label
  }))
  const maxPercent = Math.max(...clamped.map((w) => w.percent))
  const tied = clamped.filter((w) => w.percent === maxPercent)
  if (tied.length === 1) return tied[0]
  tied.sort((a, b) => {
    const pa = (a.label && WINDOW_PRIORITY[a.label]) ?? 0
    const pb = (b.label && WINDOW_PRIORITY[b.label]) ?? 0
    return pb - pa
  })
  return tied[0]
}

export function errorSnapshot(
  providerKey: ProviderKey,
  error: string,
  partial?: Partial<NormalizedSnapshot>
): NormalizedSnapshot {
  return {
    providerKey,
    fetchedAt: Date.now(),
    usagePercent: 0,
    resetAt: null,
    windowDescription: null,
    rawResponse: null,
    error,
    ...partial
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __aiLimitsCache: Map<string, NormalizedSnapshot> | undefined
}

export function getCache(): Map<string, NormalizedSnapshot> {
  if (!globalThis.__aiLimitsCache) {
    globalThis.__aiLimitsCache = new Map()
  }
  return globalThis.__aiLimitsCache
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/base.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/base.ts tests/unit/server/providers/base.test.ts
git commit -m "Add provider base interface and headline-selection logic"
```

---

## Task 5: HTML usage parser utility

**Files:**
- Create: `server/providers/html-usage-parser.ts`
- Create: `tests/unit/server/providers/html-usage-parser.test.ts`

**Interfaces:**
- Produces: `parseUsageBlocks(html, labels)`, `parsePlanName(html)`, `looksSignedOut(html)`, `extractAccountEmail(html)`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/html-usage-parser.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import {
  parseUsageBlocks,
  parsePlanName,
  looksSignedOut,
  extractAccountEmail
} from '../../../../server/providers/html-usage-parser'

describe('parseUsageBlocks', () => {
  it('extracts percent used from label block', () => {
    const html = `
      <div>
        <span>Cloud Usage</span>
        <span>Plus</span>
      </div>
      <div>
        <span>Session usage</span>
        <div class="bar"><div style="width: 35%"></div><span>35% used</span></div>
        <span data-time="2026-06-23T18:00:00Z"></span>
      </div>
      <div>
        <span>Weekly usage</span>
        <span>62% used</span>
        <span data-time="2026-06-29T00:00:00Z"></span>
      </div>
    `
    const blocks = parseUsageBlocks(html, ['Session usage', 'Hourly usage', 'Weekly usage'])
    expect(blocks.length).toBe(2)
    expect(blocks[0].label).toBe('Session usage')
    expect(blocks[0].usedPercent).toBe(35)
    expect(blocks[1].label).toBe('Weekly usage')
    expect(blocks[1].usedPercent).toBe(62)
  })

  it('falls back to width:N% when no "used" text', () => {
    const html = `<span>Session usage</span><div style="width: 80%"></div>`
    const [block] = parseUsageBlocks(html, ['Session usage'])
    expect(block.usedPercent).toBe(80)
  })
})

describe('parsePlanName', () => {
  it('reads plan name from "Cloud Usage" sibling span', () => {
    const html = `<span>Cloud Usage</span><span>Plus</span>`
    expect(parsePlanName(html)).toBe('Plus')
  })
  it('returns null when missing', () => {
    expect(parsePlanName('<span>Cloud Usage</span>')).toBeNull()
  })
})

describe('looksSignedOut', () => {
  it('detects sign-in form', () => {
    expect(looksSignedOut('<h1>Sign in to Ollama</h1><form><input type="email"><input type="password"></form>')).toBe(true)
  })
  it('detects signed-in page', () => {
    expect(looksSignedOut('<div>Cloud Usage</div>')).toBe(false)
  })
})

describe('extractAccountEmail', () => {
  it('reads email from header-email id', () => {
    expect(extractAccountEmail('<span id="header-email">user@example.com</span>')).toBe('user@example.com')
  })
  it('returns null when missing or not an email', () => {
    expect(extractAccountEmail('<span id="header-email">nope</span>')).toBeNull()
    expect(extractAccountEmail('<span>no header</span>')).toBeNull()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/html-usage-parser.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/html-usage-parser.ts**

```ts
export interface UsageBlock {
  label: string
  usedPercent: number
  resetsAt: number | null
}

const WINDOW_SIZE = 4000

function firstMatch(text: string, pattern: string, flags = 'is'): string | null {
  const re = new RegExp(pattern, flags)
  const m = re.exec(text)
  return m && m[1] ? m[1] : null
}

function windowAround(text: string, startFrom: number, stopAt: string[]): string {
  const slice = text.slice(startFrom)
  let end = WINDOW_SIZE
  for (const stop of stopAt) {
    const idx = slice.indexOf(stop)
    if (idx >= 0 && idx < end) end = idx
  }
  return slice.slice(0, end)
}

function parsePercent(text: string): number | null {
  const used = firstMatch(text, '([0-9]+(?:\\.[0-9]+)?)\\s*%\\s*used')
  if (used) return parseFloat(used)
  const width = firstMatch(text, 'width:\\s*([0-9]+(?:\\.[0-9]+)?)%')
  if (width) return parseFloat(width)
  return null
}

function parseResetIso(text: string): number | null {
  const iso = firstMatch(text, 'data-time="([^"]+)"', '')
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d.getTime()
}

export function parseUsageBlocks(html: string, labels: string[]): UsageBlock[] {
  const out: UsageBlock[] = []
  for (const label of labels) {
    const idx = html.indexOf(label)
    if (idx < 0) continue
    const tail = windowAround(html, idx + label.length, labels.filter((l) => l !== label))
    const usedPercent = parsePercent(tail)
    if (usedPercent === null) continue
    out.push({
      label,
      usedPercent,
      resetsAt: parseResetIso(tail)
    })
  }
  return out
}

export function parsePlanName(html: string): string | null {
  const raw = firstMatch(html, 'Cloud Usage\\s*</span>\\s*<span[^>]*>([^<]+)</span>')
  if (!raw) return null
  const trimmed = raw.trim()
  return trimmed ? trimmed : null
}

export function looksSignedOut(html: string): boolean {
  const lower = html.toLowerCase()
  const signInHeading = lower.includes('sign in to') || lower.includes('log in to')
  const hasAuthForm = lower.includes('<form')
  const hasEmailField = lower.includes('type="email"') || lower.includes('name="email"')
  const hasPasswordField = lower.includes('type="password"') || lower.includes('name="password"')
  return signInHeading && hasAuthForm && (hasEmailField || hasPasswordField)
}

export function extractAccountEmail(html: string): string | null {
  const raw = firstMatch(html, 'id="header-email"[^>]*>([^<]+)<')
  if (!raw) return null
  const trimmed = raw.trim()
  return trimmed.includes('@') ? trimmed : null
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/html-usage-parser.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/html-usage-parser.ts tests/unit/server/providers/html-usage-parser.test.ts
git commit -m "Add shared HTML usage parser for Ollama/MiniMax cookie paths"
```

---

## Task 6: Probe-and-parse-headers utility

**Files:**
- Create: `server/providers/probe-headers.ts`
- Create: `tests/unit/server/providers/probe-headers.test.ts`

**Interfaces:**
- Produces: `parseRateLimitHeaders(headers, schema): WindowCandidate[]`, `HeaderSchemaEntry`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/probe-headers.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { parseRateLimitHeaders } from '../../../../server/providers/probe-headers'

function headersFromObject(obj: Record<string, string>): Headers {
  const h = new Headers()
  for (const [k, v] of Object.entries(obj)) h.set(k, v)
  return h
}

describe('parseRateLimitHeaders', () => {
  it('parses OpenAI x-ratelimit-* headers', () => {
    const h = headersFromObject({
      'x-ratelimit-limit-tokens': '150000',
      'x-ratelimit-remaining-tokens': '15000',
      'x-ratelimit-limit-requests': '60',
      'x-ratelimit-remaining-requests': '12'
    })
    const out = parseRateLimitHeaders(h, [
      { label: 'RPM', remainingHeader: 'x-ratelimit-remaining-requests', limitHeader: 'x-ratelimit-limit-requests' },
      { label: 'TPM', remainingHeader: 'x-ratelimit-remaining-tokens', limitHeader: 'x-ratelimit-limit-tokens' }
    ])
    expect(out).toHaveLength(2)
    const tpm = out.find((w) => w.label === 'TPM')!
    expect(tpm.percent).toBe(90)
  })

  it('skips headers that are missing', () => {
    const h = headersFromObject({ 'x-ratelimit-limit-tokens': '1000' })
    const out = parseRateLimitHeaders(h, [
      { label: 'TPM', remainingHeader: 'x-ratelimit-remaining-tokens', limitHeader: 'x-ratelimit-limit-tokens' }
    ])
    expect(out).toHaveLength(0)
  })

  it('parses Anthropic anthropic-ratelimit-tokens-* headers', () => {
    const h = headersFromObject({
      'anthropic-ratelimit-tokens-limit': '50000',
      'anthropic-ratelimit-tokens-remaining': '10000'
    })
    const out = parseRateLimitHeaders(h, [
      { label: 'ITPM+OTPM', remainingHeader: 'anthropic-ratelimit-tokens-remaining', limitHeader: 'anthropic-ratelimit-tokens-limit' }
    ])
    expect(out[0].percent).toBe(80)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/probe-headers.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/probe-headers.ts**

```ts
import type { WindowCandidate } from './base'

export interface HeaderSchemaEntry {
  label: string
  remainingHeader: string
  limitHeader: string
}

export function parseRateLimitHeaders(
  headers: Headers,
  schema: HeaderSchemaEntry[]
): WindowCandidate[] {
  const out: WindowCandidate[] = []
  for (const entry of schema) {
    const remaining = headers.get(entry.remainingHeader)
    const limit = headers.get(entry.limitHeader)
    if (remaining === null || limit === null) continue
    const remNum = parseFloat(remaining)
    const limNum = parseFloat(limit)
    if (!Number.isFinite(remNum) || !Number.isFinite(limNum) || limNum <= 0) continue
    const usedPercent = Math.max(0, Math.min(100, ((limNum - remNum) / limNum) * 100))
    out.push({ label: entry.label, percent: usedPercent })
  }
  return out
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/probe-headers.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/probe-headers.ts tests/unit/server/providers/probe-headers.test.ts
git commit -m "Add probe-headers parser for OpenAI/Gemini/Anthropic fallback"
```

---

## Task 7: Anthropic OAuth usage API client

**Files:**
- Create: `server/providers/anthropic-oauth-usage.ts`
- Create: `tests/unit/server/providers/anthropic-oauth-usage.test.ts`

**Interfaces:**
- Produces: `fetchAnthropicOAuthUsage(accessToken)`, `parseOAuthUsage(json)`, type `OAuthUsageResponse`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/anthropic-oauth-usage.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { parseOAuthUsage } from '../../../../server/providers/anthropic-oauth-usage'

describe('parseOAuthUsage', () => {
  it('extracts 5h and 7-day windows', () => {
    const json = {
      five_hour: { utilization: 0.42, resets_at: '2026-06-23T18:00:00Z' },
      seven_day: { utilization: 0.31, resets_at: '2026-06-29T00:00:00Z' },
      seven_day_opus: null,
      seven_day_sonnet: { utilization: 0.18, resets_at: '2026-06-29T00:00:00Z' }
    }
    const windows = parseOAuthUsage(json)
    expect(windows.length).toBe(3)
    expect(windows.find((w) => w.label === '5h rolling')?.percent).toBe(42)
    expect(windows.find((w) => w.label === 'weekly')?.percent).toBe(31)
  })

  it('handles missing windows gracefully', () => {
    const windows = parseOAuthUsage({})
    expect(windows).toHaveLength(0)
  })

  it('skips windows with null utilization', () => {
    const windows = parseOAuthUsage({
      five_hour: { utilization: null, resets_at: null },
      seven_day: { utilization: 0.5, resets_at: '2026-06-29T00:00:00Z' }
    })
    expect(windows.length).toBe(1)
    expect(windows[0].label).toBe('weekly')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/anthropic-oauth-usage.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/anthropic-oauth-usage.ts**

```ts
interface OAuthWindow {
  utilization: number | null
  resets_at: string | null
}

export interface OAuthUsageResponse {
  five_hour?: OAuthWindow | null
  seven_day?: OAuthWindow | null
  seven_day_opus?: OAuthWindow | null
  seven_day_sonnet?: OAuthWindow | null
  seven_day_oauth_apps?: OAuthWindow | null
}

function windowFromUtilization(utilization: number | null | undefined): number | null {
  if (utilization === null || utilization === undefined) return null
  if (!Number.isFinite(utilization)) return null
  return Math.max(0, Math.min(100, utilization * 100))
}

function resetsAt(iso: string | null | undefined): number | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? null : t
}

export function parseOAuthUsage(json: unknown): Array<{ label: string; percent: number; resetsAt: number | null }> {
  const r = (json ?? {}) as OAuthUsageResponse
  const out: Array<{ label: string; percent: number; resetsAt: number | null }> = []

  const fiveHourPct = windowFromUtilization(r.five_hour?.utilization)
  if (fiveHourPct !== null) {
    out.push({ label: '5h rolling', percent: fiveHourPct, resetsAt: resetsAt(r.five_hour?.resets_at) })
  }
  const weeklyPct = windowFromUtilization(r.seven_day?.utilization)
  if (weeklyPct !== null) {
    out.push({ label: 'weekly', percent: weeklyPct, resetsAt: resetsAt(r.seven_day?.resets_at) })
  }
  const sonnetPct = windowFromUtilization(r.seven_day_sonnet?.utilization)
  if (sonnetPct !== null) {
    out.push({ label: 'weekly (sonnet)', percent: sonnetPct, resetsAt: resetsAt(r.seven_day_sonnet?.resets_at) })
  }
  const opusPct = windowFromUtilization(r.seven_day_opus?.utilization)
  if (opusPct !== null) {
    out.push({ label: 'weekly (opus)', percent: opusPct, resetsAt: resetsAt(r.seven_day_opus?.resets_at) })
  }
  return out
}

export async function fetchAnthropicOAuthUsage(accessToken: string): Promise<OAuthUsageResponse> {
  const res = await fetch('https://api.anthropic.com/api/oauth/usage', {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'oauth-2025-04-20'
    }
  })
  if (!res.ok) {
    throw new Error(`Anthropic OAuth usage API returned ${res.status}`)
  }
  return await res.json() as OAuthUsageResponse
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/anthropic-oauth-usage.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/anthropic-oauth-usage.ts tests/unit/server/providers/anthropic-oauth-usage.test.ts
git commit -m "Add Anthropic OAuth usage API client and parser"
```

---

## Task 8: Anthropic provider

**Files:**
- Create: `server/providers/anthropic.ts`
- Create: `tests/unit/server/providers/anthropic.test.ts`

**Interfaces:**
- Produces: `anthropicFetcher: ProviderFetcher` with `key: 'anthropic'`, `displayName: 'CLAUDE'`
- Source priority: OAuth usage API

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/anthropic.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { anthropicFetcher } from '../../../../server/providers/anthropic'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('anthropicFetcher.validateCredentials', () => {
  it('accepts an OAuth token', async () => {
    const out = await anthropicFetcher.validateCredentials({ kind: 'api-key', apiKey: 'sk-ant-oat01-test' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty token', async () => {
    const out = await anthropicFetcher.validateCredentials({ kind: 'api-key', apiKey: '' })
    expect(out.ok).toBe(false)
  })
})

describe('anthropicFetcher.fetch (OAuth path)', () => {
  it('returns normalized snapshot from OAuth usage response', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      five_hour: { utilization: 0.42, resets_at: '2026-06-23T18:00:00Z' },
      seven_day: { utilization: 0.31, resets_at: '2026-06-29T00:00:00Z' }
    }), { status: 200 }))

    const snap = await anthropicFetcher.fetch({ kind: 'api-key', apiKey: 'sk-ant-oat01-test' })

    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(42)
    expect(snap.windowDescription).toBe('5h rolling')
    expect(snap.resetAt).toBe(new Date('2026-06-23T18:00:00Z').getTime())
  })

  it('reports error on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
    const snap = await anthropicFetcher.fetch({ kind: 'api-key', apiKey: 'bad' })
    expect(snap.error).toContain('401')
    expect(snap.usagePercent).toBe(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/anthropic.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/anthropic.ts**

```ts
import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { selectHeadline, errorSnapshot } from './base'
import { fetchAnthropicOAuthUsage, parseOAuthUsage } from './anthropic-oauth-usage'

export const anthropicFetcher: ProviderFetcher = {
  key: 'anthropic',
  displayName: 'CLAUDE',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind !== 'api-key') return { ok: false, reason: 'Anthropic requires an OAuth token' }
    if (!creds.apiKey || !creds.apiKey.startsWith('sk-ant-')) {
      return { ok: false, reason: 'Token must look like sk-ant-…' }
    }
    return { ok: true }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind !== 'api-key') {
      return errorSnapshot('anthropic', 'Anthropic requires an OAuth token in this MVP')
    }
    try {
      const usage = await fetchAnthropicOAuthUsage(creds.apiKey)
      const fullWindows = parseOAuthUsage(usage)
      const headline = selectHeadline(fullWindows.map((w) => ({ percent: w.percent, label: w.label })))
      const matched = fullWindows.find((w) => w.label === headline.label)
      return {
        providerKey: 'anthropic',
        fetchedAt: Date.now(),
        usagePercent: headline.percent,
        resetAt: matched?.resetsAt ?? null,
        windowDescription: headline.label,
        rawResponse: usage,
        error: null
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      return errorSnapshot('anthropic', message)
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/anthropic.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/anthropic.ts tests/unit/server/providers/anthropic.test.ts
git commit -m "Add Anthropic provider (OAuth usage API path)"
```

---

## Task 9: OpenAI provider

**Files:**
- Create: `server/providers/openai.ts`
- Create: `tests/unit/server/providers/openai.test.ts`

**Interfaces:**
- Produces: `openaiFetcher: ProviderFetcher` with `key: 'openai'`, `displayName: 'OPENAI'`
- Source: probe `GET /v1/models`, parse `x-ratelimit-*` headers

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/openai.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { openaiFetcher } from '../../../../server/providers/openai'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('openaiFetcher.validateCredentials', () => {
  it('accepts an sk-… key', async () => {
    const out = await openaiFetcher.validateCredentials({ kind: 'api-key', apiKey: 'sk-test-123' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty key', async () => {
    const out = await openaiFetcher.validateCredentials({ kind: 'api-key', apiKey: '' })
    expect(out.ok).toBe(false)
  })
})

describe('openaiFetcher.fetch (probe headers)', () => {
  it('returns normalized snapshot from x-ratelimit-* headers', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 200,
      headers: {
        'x-ratelimit-limit-tokens': '150000',
        'x-ratelimit-remaining-tokens': '15000',
        'x-ratelimit-limit-requests': '60',
        'x-ratelimit-remaining-requests': '12'
      }
    }))
    const snap = await openaiFetcher.fetch({ kind: 'api-key', apiKey: 'sk-test' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(90)
    expect(snap.windowDescription).toBe('TPM')
  })

  it('reports error on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
    const snap = await openaiFetcher.fetch({ kind: 'api-key', apiKey: 'bad' })
    expect(snap.error).toContain('401')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/openai.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/openai.ts**

```ts
import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { selectHeadline, errorSnapshot } from './base'
import { parseRateLimitHeaders } from './probe-headers'

const OPENAI_HEADERS: Parameters<typeof parseRateLimitHeaders>[1] = [
  { label: 'RPM', remainingHeader: 'x-ratelimit-remaining-requests', limitHeader: 'x-ratelimit-limit-requests' },
  { label: 'TPM', remainingHeader: 'x-ratelimit-remaining-tokens',   limitHeader: 'x-ratelimit-limit-tokens' }
]

export const openaiFetcher: ProviderFetcher = {
  key: 'openai',
  displayName: 'OPENAI',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind !== 'api-key') return { ok: false, reason: 'OpenAI requires an API key' }
    if (!creds.apiKey || !creds.apiKey.startsWith('sk-')) {
      return { ok: false, reason: 'Key must start with sk-' }
    }
    return { ok: true }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind !== 'api-key') return errorSnapshot('openai', 'OpenAI requires an API key')
    try {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { 'Authorization': `Bearer ${creds.apiKey}` }
      })
      if (!res.ok) {
        return errorSnapshot('openai', `OpenAI /v1/models returned ${res.status}`)
      }
      const windows = parseRateLimitHeaders(res.headers, OPENAI_HEADERS)
      const headline = selectHeadline(windows)
      return {
        providerKey: 'openai',
        fetchedAt: Date.now(),
        usagePercent: headline.percent,
        resetAt: null,
        windowDescription: headline.label,
        rawResponse: { headers: Object.fromEntries(res.headers.entries()) },
        error: null
      }
    } catch (e) {
      return errorSnapshot('openai', e instanceof Error ? e.message : String(e))
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/openai.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/openai.ts tests/unit/server/providers/openai.test.ts
git commit -m "Add OpenAI provider (probe headers from /v1/models)"
```

---

## Task 10: Google Gemini provider

**Files:**
- Create: `server/providers/google.ts`
- Create: `tests/unit/server/providers/google.test.ts`

**Interfaces:**
- Produces: `googleFetcher: ProviderFetcher` with `key: 'google'`, `displayName: 'GEMINI'`
- Source: probe `generateContent` with `maxOutputTokens: 1`, parse headers

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/google.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { googleFetcher } from '../../../../server/providers/google'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('googleFetcher.validateCredentials', () => {
  it('accepts an AIza… key', async () => {
    const out = await googleFetcher.validateCredentials({ kind: 'api-key', apiKey: 'AIzaSyD-test' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty', async () => {
    const out = await googleFetcher.validateCredentials({ kind: 'api-key', apiKey: '' })
    expect(out.ok).toBe(false)
  })
})

describe('googleFetcher.fetch (probe)', () => {
  it('returns snapshot from x-ratelimit-* headers', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 200,
      headers: {
        'x-ratelimit-limit': '60',
        'x-ratelimit-remaining': '6'
      }
    }))
    const snap = await googleFetcher.fetch({ kind: 'api-key', apiKey: 'AIzaSyD-test' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(90)
  })

  it('reports error on 403', async () => {
    fetchMock.mockResolvedValueOnce(new Response('forbidden', { status: 403 }))
    const snap = await googleFetcher.fetch({ kind: 'api-key', apiKey: 'bad' })
    expect(snap.error).toContain('403')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/google.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/google.ts**

```ts
import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { selectHeadline, errorSnapshot } from './base'
import { parseRateLimitHeaders } from './probe-headers'

const GEMINI_HEADERS: Parameters<typeof parseRateLimitHeaders>[1] = [
  { label: 'RPM', remainingHeader: 'x-ratelimit-remaining', limitHeader: 'x-ratelimit-limit' }
]

export const googleFetcher: ProviderFetcher = {
  key: 'google',
  displayName: 'GEMINI',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind !== 'api-key') return { ok: false, reason: 'Gemini requires an API key' }
    if (!creds.apiKey || !creds.apiKey.startsWith('AIza')) {
      return { ok: false, reason: 'Key must start with AIza' }
    }
    return { ok: true }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind !== 'api-key') return errorSnapshot('google', 'Gemini requires an API key')
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(creds.apiKey)}`
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'hi' }] }],
          generationConfig: { maxOutputTokens: 1 }
        })
      })
      if (!res.ok) {
        return errorSnapshot('google', `Gemini generateContent returned ${res.status}`)
      }
      const windows = parseRateLimitHeaders(res.headers, GEMINI_HEADERS)
      const headline = selectHeadline(windows)
      return {
        providerKey: 'google',
        fetchedAt: Date.now(),
        usagePercent: headline.percent,
        resetAt: null,
        windowDescription: headline.label,
        rawResponse: { headers: Object.fromEntries(res.headers.entries()) },
        error: null
      }
    } catch (e) {
      return errorSnapshot('google', e instanceof Error ? e.message : String(e))
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/google.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/google.ts tests/unit/server/providers/google.test.ts
git commit -m "Add Google Gemini provider (probe generateContent)"
```

---

## Task 11: Ollama Cloud provider

**Files:**
- Create: `server/providers/ollama-cloud.ts`
- Create: `tests/unit/server/providers/ollama-cloud.test.ts`

**Interfaces:**
- Produces: `ollamaCloudFetcher: ProviderFetcher` with `key: 'ollama-cloud'`, `displayName: 'OLLAMA'`
- Source priority: cookie scrape of `/settings` → API key model count

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/ollama-cloud.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ollamaCloudFetcher } from '../../../../server/providers/ollama-cloud'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ollamaCloudFetcher.validateCredentials', () => {
  it('accepts a non-empty cookie header', async () => {
    const out = await ollamaCloudFetcher.validateCredentials({ kind: 'cookie', cookieHeader: 'session=abc123' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty cookie', async () => {
    const out = await ollamaCloudFetcher.validateCredentials({ kind: 'cookie', cookieHeader: '' })
    expect(out.ok).toBe(false)
  })
})

describe('ollamaCloudFetcher.fetch (cookie path)', () => {
  it('parses session and weekly percentages from /settings HTML', async () => {
    const html = `
      <span>Cloud Usage</span><span>Plus</span>
      <span>Session usage</span><div style="width: 35%"></div><span>35% used</span><span data-time="2026-06-23T18:00:00Z"></span>
      <span>Weekly usage</span><span>62% used</span><span data-time="2026-06-29T00:00:00Z"></span>
    `
    fetchMock.mockResolvedValueOnce(new Response(html, { status: 200 }))
    const snap = await ollamaCloudFetcher.fetch({ kind: 'cookie', cookieHeader: 'session=abc123' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(62)
    expect(snap.windowDescription).toBe('Weekly usage')
  })

  it('returns auth error on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
    const snap = await ollamaCloudFetcher.fetch({ kind: 'cookie', cookieHeader: 'session=bad' })
    expect(snap.error).toMatch(/auth|401/i)
  })
})

describe('ollamaCloudFetcher.fetch (API key fallback)', () => {
  it('reports model count when no cookie path available', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ models: [{}, {}, {}] }), { status: 200 }))
    const snap = await ollamaCloudFetcher.fetch({ kind: 'api-key', apiKey: 'ollama-test' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(0)
    expect(snap.windowDescription).toContain('3 models')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/ollama-cloud.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/ollama-cloud.ts**

```ts
import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { errorSnapshot } from './base'
import { parseUsageBlocks, parsePlanName, looksSignedOut, extractAccountEmail } from './html-usage-parser'

const SETTINGS_URL = 'https://ollama.com/settings'
const TAGS_URL = 'https://ollama.com/api/tags'
const LABELS = ['Session usage', 'Hourly usage', 'Weekly usage']

export const ollamaCloudFetcher: ProviderFetcher = {
  key: 'ollama-cloud',
  displayName: 'OLLAMA',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind === 'cookie') {
      if (!creds.cookieHeader || !creds.cookieHeader.includes('=')) {
        return { ok: false, reason: 'Cookie header must contain key=value pairs' }
      }
      return { ok: true }
    }
    if (creds.kind === 'api-key') {
      if (!creds.apiKey) return { ok: false, reason: 'API key required' }
      return { ok: true }
    }
    return { ok: false, reason: 'Unsupported credential kind' }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind === 'cookie') {
      try {
        const res = await fetch(SETTINGS_URL, {
          headers: {
            'cookie': creds.cookieHeader,
            'user-agent': 'Mozilla/5.0 (compatible; ai-limits-dashboard/0.1)'
          }
        })
        if (res.status === 401 || res.status === 403) {
          return errorSnapshot('ollama-cloud', `Auth error: ${res.status} — cookie expired?`)
        }
        if (!res.ok) {
          return errorSnapshot('ollama-cloud', `Ollama /settings returned ${res.status}`)
        }
        const html = await res.text()
        if (looksSignedOut(html)) {
          return errorSnapshot('ollama-cloud', 'Cookie expired — re-paste in settings')
        }
        const blocks = parseUsageBlocks(html, LABELS)
        if (blocks.length === 0) {
          return errorSnapshot('ollama-cloud', 'No usage data in page — Ollama HTML may have changed')
        }
        const plan = parsePlanName(html)
        const email = extractAccountEmail(html)
        const headline = blocks.reduce((acc, b) => (b.usedPercent > acc.usedPercent ? b : acc))
        return {
          providerKey: 'ollama-cloud',
          fetchedAt: Date.now(),
          usagePercent: headline.usedPercent,
          resetAt: headline.resetsAt,
          windowDescription: headline.label,
          rawResponse: { plan, email, blocks, htmlSnippet: html.slice(0, 2000) },
          error: null
        }
      } catch (e) {
        return errorSnapshot('ollama-cloud', e instanceof Error ? e.message : String(e))
      }
    }

    if (creds.kind === 'api-key') {
      try {
        const res = await fetch(TAGS_URL, {
          headers: { 'Authorization': `Bearer ${creds.apiKey}` }
        })
        if (!res.ok) {
          return errorSnapshot('ollama-cloud', `Ollama /api/tags returned ${res.status}`)
        }
        const json = await res.json() as { models: unknown[] }
        return {
          providerKey: 'ollama-cloud',
          fetchedAt: Date.now(),
          usagePercent: 0,
          resetAt: null,
          windowDescription: `${json.models.length} cloud models available`,
          rawResponse: { modelCount: json.models.length },
          error: null
        }
      } catch (e) {
        return errorSnapshot('ollama-cloud', e instanceof Error ? e.message : String(e))
      }
    }

    return errorSnapshot('ollama-cloud', 'Unsupported credential kind')
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/ollama-cloud.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/ollama-cloud.ts tests/unit/server/providers/ollama-cloud.test.ts
git commit -m "Add Ollama Cloud provider (cookie scrape + API key fallback)"
```

---

## Task 12: MiniMax provider

**Files:**
- Create: `server/providers/minimax.ts`
- Create: `tests/unit/server/providers/minimax.test.ts`

**Interfaces:**
- Produces: `minimaxFetcher: ProviderFetcher` with `key: 'minimax'`, `displayName: 'MINIMAX'`
- Source priority: cookie scrape → Anthropic-compatible probe

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/minimax.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { minimaxFetcher } from '../../../../server/providers/minimax'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('minimaxFetcher.validateCredentials', () => {
  it('accepts a subscription key', async () => {
    const out = await minimaxFetcher.validateCredentials({ kind: 'api-key', apiKey: 'eyJ-test' })
    expect(out.ok).toBe(true)
  })
  it('accepts a cookie header', async () => {
    const out = await minimaxFetcher.validateCredentials({ kind: 'cookie', cookieHeader: 'session=abc' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty', async () => {
    expect((await minimaxFetcher.validateCredentials({ kind: 'api-key', apiKey: '' })).ok).toBe(false)
  })
})

describe('minimaxFetcher.fetch (cookie path)', () => {
  it('parses 5h and weekly from console HTML', async () => {
    const html = `
      <span>Cloud Usage</span><span>Plus</span>
      <span>Session usage</span><span>20% used</span><span data-time="2026-06-23T18:00:00Z"></span>
      <span>Weekly usage</span><span>45% used</span><span data-time="2026-06-29T00:00:00Z"></span>
    `
    fetchMock.mockResolvedValueOnce(new Response(html, { status: 200 }))
    const snap = await minimaxFetcher.fetch({ kind: 'cookie', cookieHeader: 'session=abc' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(45)
    expect(snap.windowDescription).toBe('Weekly usage')
  })
})

describe('minimaxFetcher.fetch (Anthropic-compatible probe fallback)', () => {
  it('returns snapshot from anthropic-ratelimit-* headers', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 200,
      headers: {
        'anthropic-ratelimit-tokens-limit': '100000',
        'anthropic-ratelimit-tokens-remaining': '25000'
      }
    }))
    const snap = await minimaxFetcher.fetch({ kind: 'api-key', apiKey: 'eyJ-test' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(75)
    expect(snap.windowDescription).toBe('ITPM+OTPM')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/minimax.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/minimax.ts**

```ts
import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { errorSnapshot } from './base'
import { parseUsageBlocks, parsePlanName, looksSignedOut, extractAccountEmail } from './html-usage-parser'
import { parseRateLimitHeaders } from './probe-headers'

const PROBE_URL = 'https://api.minimax.io/anthropic/v1/messages'
const ANTHROPIC_HEADERS: Parameters<typeof parseRateLimitHeaders>[1] = [
  { label: 'RPM', remainingHeader: 'anthropic-ratelimit-requests-remaining', limitHeader: 'anthropic-ratelimit-requests-limit' },
  { label: 'ITPM+OTPM', remainingHeader: 'anthropic-ratelimit-tokens-remaining', limitHeader: 'anthropic-ratelimit-tokens-limit' }
]
const LABELS = ['Session usage', 'Hourly usage', 'Weekly usage']

export const minimaxFetcher: ProviderFetcher = {
  key: 'minimax',
  displayName: 'MINIMAX',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind === 'cookie') {
      return creds.cookieHeader && creds.cookieHeader.includes('=')
        ? { ok: true }
        : { ok: false, reason: 'Cookie header must contain key=value pairs' }
    }
    if (creds.kind === 'api-key') {
      return creds.apiKey ? { ok: true } : { ok: false, reason: 'Subscription key required' }
    }
    return { ok: false, reason: 'Unsupported credential kind' }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind === 'cookie') {
      return fetchViaCookie(creds.cookieHeader)
    }
    if (creds.kind === 'api-key') {
      return fetchViaProbe(creds.apiKey)
    }
    return errorSnapshot('minimax', 'Unsupported credential kind')
  }
}

async function fetchViaCookie(cookieHeader: string): Promise<NormalizedSnapshot> {
  try {
    const res = await fetch('https://platform.minimax.io/user-center/payment/token-plan', {
      headers: {
        'cookie': cookieHeader,
        'user-agent': 'Mozilla/5.0 (compatible; ai-limits-dashboard/0.1)'
      }
    })
    if (res.status === 401 || res.status === 403) {
      return errorSnapshot('minimax', `Auth error: ${res.status} — cookie expired?`)
    }
    if (!res.ok) {
      return errorSnapshot('minimax', `MiniMax console returned ${res.status}`)
    }
    const html = await res.text()
    if (looksSignedOut(html)) {
      return errorSnapshot('minimax', 'Cookie expired — re-paste in settings')
    }
    const blocks = parseUsageBlocks(html, LABELS)
    if (blocks.length === 0) {
      return errorSnapshot('minimax', 'No usage data found — MiniMax HTML may have changed')
    }
    const plan = parsePlanName(html)
    const email = extractAccountEmail(html)
    const headline = blocks.reduce((acc, b) => (b.usedPercent > acc.usedPercent ? b : acc))
    return {
      providerKey: 'minimax',
      fetchedAt: Date.now(),
      usagePercent: headline.usedPercent,
      resetAt: headline.resetsAt,
      windowDescription: headline.label,
      rawResponse: { plan, email, blocks, htmlSnippet: html.slice(0, 2000) },
      error: null
    }
  } catch (e) {
    return errorSnapshot('minimax', e instanceof Error ? e.message : String(e))
  }
}

async function fetchViaProbe(apiKey: string): Promise<NormalizedSnapshot> {
  try {
    const res = await fetch(PROBE_URL, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'MiniMax-M3',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'ping' }]
      })
    })
    if (!res.ok && res.status !== 429) {
      return errorSnapshot('minimax', `MiniMax probe returned ${res.status}`)
    }
    const windows = parseRateLimitHeaders(res.headers, ANTHROPIC_HEADERS)
    if (windows.length === 0) {
      return {
        providerKey: 'minimax',
        fetchedAt: Date.now(),
        usagePercent: 0,
        resetAt: null,
        windowDescription: 'connected (no rate-limit headers)',
        rawResponse: { status: res.status },
        error: null
      }
    }
    const headline = windows.reduce((acc, w) => (w.percent > acc.percent ? w : acc))
    return {
      providerKey: 'minimax',
      fetchedAt: Date.now(),
      usagePercent: headline.percent,
      resetAt: null,
      windowDescription: headline.label,
      rawResponse: { headers: Object.fromEntries(res.headers.entries()) },
      error: null
    }
  } catch (e) {
    return errorSnapshot('minimax', e instanceof Error ? e.message : String(e))
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/minimax.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/minimax.ts tests/unit/server/providers/minimax.test.ts
git commit -m "Add MiniMax provider (cookie scrape + anthropic-compatible probe)"
```

---

## Task 13: Provider registry

**Files:**
- Create: `server/providers/registry.ts`
- Create: `tests/unit/server/providers/registry.test.ts`

**Interfaces:**
- Produces: `ALL_PROVIDERS`, `getFetcher(key)`, `PROVIDER_DISPLAY_ORDER`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/providers/registry.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { ALL_PROVIDERS, getFetcher, PROVIDER_DISPLAY_ORDER } from '../../../../server/providers/registry'

describe('registry', () => {
  it('contains all five providers', () => {
    expect(ALL_PROVIDERS.map((p) => p.key).sort()).toEqual(
      ['anthropic', 'google', 'minimax', 'ollama-cloud', 'openai'].sort()
    )
  })

  it('getFetcher returns the right fetcher by key', () => {
    expect(getFetcher('anthropic').displayName).toBe('CLAUDE')
    expect(getFetcher('openai').displayName).toBe('OPENAI')
    expect(getFetcher('google').displayName).toBe('GEMINI')
    expect(getFetcher('ollama-cloud').displayName).toBe('OLLAMA')
    expect(getFetcher('minimax').displayName).toBe('MINIMAX')
  })

  it('throws on unknown provider', () => {
    expect(() => getFetcher('nope' as never)).toThrow()
  })

  it('PROVIDER_DISPLAY_ORDER includes all keys', () => {
    expect(new Set(PROVIDER_DISPLAY_ORDER)).toEqual(new Set(ALL_PROVIDERS.map((p) => p.key)))
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/providers/registry.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/providers/registry.ts**

```ts
import type { ProviderFetcher, ProviderKey } from './base'
import { anthropicFetcher } from './anthropic'
import { openaiFetcher } from './openai'
import { googleFetcher } from './google'
import { ollamaCloudFetcher } from './ollama-cloud'
import { minimaxFetcher } from './minimax'

export const ALL_PROVIDERS: readonly ProviderFetcher[] = [
  anthropicFetcher,
  openaiFetcher,
  googleFetcher,
  ollamaCloudFetcher,
  minimaxFetcher
] as const

export const PROVIDER_DISPLAY_ORDER: readonly ProviderKey[] = [
  'anthropic',
  'openai',
  'google',
  'ollama-cloud',
  'minimax'
] as const

const BY_KEY = new Map<ProviderKey, ProviderFetcher>(ALL_PROVIDERS.map((p) => [p.key, p]))

export function getFetcher(key: ProviderKey): ProviderFetcher {
  const f = BY_KEY.get(key)
  if (!f) throw new Error(`Unknown provider key: ${key}`)
  return f
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/providers/registry.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/providers/registry.ts tests/unit/server/providers/registry.test.ts
git commit -m "Add provider registry with display order"
```

---

## Task 14: Polling scheduler

**Files:**
- Create: `server/polling/scheduler.ts`
- Create: `tests/unit/server/polling/scheduler.test.ts`

**Interfaces:**
- Produces: `runOnePollCycle(deps)`, `startScheduler(opts)` returning `{ stop() }`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/server/polling/scheduler.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest'
import { runOnePollCycle } from '../../../../server/polling/scheduler'
import type { ProviderFetcher, NormalizedSnapshot } from '../../../server/providers/base'

const fakeFetcher: ProviderFetcher = {
  key: 'anthropic',
  displayName: 'CLAUDE',
  validateCredentials: vi.fn(async () => ({ ok: true })),
  fetch: vi.fn(async (): Promise<NormalizedSnapshot> => ({
    providerKey: 'anthropic',
    fetchedAt: 1700000000000,
    usagePercent: 42,
    resetAt: null,
    windowDescription: '5h rolling',
    rawResponse: null,
    error: null
  }))
}

const upsertMock = vi.fn(async () => undefined)

describe('runOnePollCycle', () => {
  it('decrypts credentials, fetches, and upserts for each enabled provider', async () => {
    const decrypt = vi.fn(async (_: string) => JSON.stringify({ kind: 'api-key', apiKey: 'sk-test' }))
    await runOnePollCycle({
      enabledProviders: [{ providerKey: 'anthropic', credentials: 'encrypted-blob', pollIntervalSeconds: 300 }],
      fetchers: new Map([['anthropic', fakeFetcher]]),
      decrypt,
      upsertSnapshot: upsertMock,
      staggerMs: 0
    })
    expect(decrypt).toHaveBeenCalledWith('encrypted-blob')
    expect(fakeFetcher.fetch).toHaveBeenCalledOnce()
    expect(upsertMock).toHaveBeenCalledOnce()
    expect(upsertMock.mock.calls[0][0]).toMatchObject({
      providerKey: 'anthropic',
      usagePercent: 42,
      windowDescription: '5h rolling'
    })
  })

  it('upserts an error snapshot when fetch throws', async () => {
    const brokenFetcher: ProviderFetcher = {
      ...fakeFetcher,
      fetch: vi.fn(async () => { throw new Error('boom') })
    }
    await runOnePollCycle({
      enabledProviders: [{ providerKey: 'anthropic', credentials: 'enc', pollIntervalSeconds: 300 }],
      fetchers: new Map([['anthropic', brokenFetcher]]),
      decrypt: async () => '{"kind":"api-key","apiKey":"x"}',
      upsertSnapshot: upsertMock,
      staggerMs: 0
    })
    expect(upsertMock.mock.calls[0][0]).toMatchObject({
      providerKey: 'anthropic',
      error: expect.stringContaining('boom')
    })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/server/polling/scheduler.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement server/polling/scheduler.ts**

```ts
import type { ProviderFetcher, ProviderKey, NormalizedSnapshot, ProviderCredentials } from '../providers/base'

export interface EnabledProviderRow {
  providerKey: ProviderKey
  credentials: string
  pollIntervalSeconds: number
}

export interface PollCycleDeps {
  enabledProviders: EnabledProviderRow[]
  fetchers: Map<ProviderKey, ProviderFetcher>
  decrypt: (payload: string) => Promise<string>
  upsertSnapshot: (snapshot: NormalizedSnapshot) => Promise<void>
  staggerMs?: number
  now?: () => number
}

export async function runOnePollCycle(deps: PollCycleDeps): Promise<void> {
  const stagger = deps.staggerMs ?? 1200
  const now = deps.now ?? Date.now
  for (const row of deps.enabledProviders) {
    const fetcher = deps.fetchers.get(row.providerKey)
    if (!fetcher) continue
    let snapshot: NormalizedSnapshot
    try {
      const plain = await deps.decrypt(row.credentials)
      const creds = JSON.parse(plain) as ProviderCredentials
      snapshot = await fetcher.fetch(creds)
    } catch (e) {
      snapshot = {
        providerKey: row.providerKey,
        fetchedAt: now(),
        usagePercent: 0,
        resetAt: null,
        windowDescription: null,
        rawResponse: null,
        error: e instanceof Error ? e.message : String(e)
      }
    }
    await deps.upsertSnapshot(snapshot)
    if (stagger > 0) await sleep(stagger)
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function startScheduler(opts: {
  getEnabledProviders: () => Promise<EnabledProviderRow[]>
  fetchers: Map<ProviderKey, ProviderFetcher>
  decrypt: (payload: string) => Promise<string>
  upsertSnapshot: (snapshot: NormalizedSnapshot) => Promise<void>
}): { stop: () => void } {
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null

  const tick = async () => {
    if (stopped) return
    try {
      const enabled = await opts.getEnabledProviders()
      await runOnePollCycle({
        enabledProviders: enabled,
        fetchers: opts.fetchers,
        decrypt: opts.decrypt,
        upsertSnapshot: opts.upsertSnapshot
      })
    } catch (e) {
      console.error('[polling] cycle error', e instanceof Error ? e.message : String(e))
    }
    if (!stopped) {
      timer = setTimeout(tick, 5 * 60 * 1000)
    }
  }

  timer = setTimeout(tick, 5_000)

  return {
    stop() {
      stopped = true
      if (timer) clearTimeout(timer)
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/server/polling/scheduler.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/polling/scheduler.ts tests/unit/server/polling/scheduler.test.ts
git commit -m "Add polling scheduler with stagger, error capture, pluggable deps"
```

---

## Task 15: API endpoints — dashboard, history, refresh

**Files:**
- Create: `server/api/dashboard.get.ts`
- Create: `server/api/dashboard/[provider]/history.get.ts`
- Create: `server/api/providers/[provider]/refresh.post.ts`
- Create: `server/plugins/polling.ts`

**Interfaces:**
- `GET /api/dashboard` → `{ snapshots: Record<ProviderKey, NormalizedSnapshot | null> }`
- `GET /api/dashboard/[provider]/history?days=7` → `{ snapshots: UsageSnapshot[] }`
- `POST /api/providers/[provider]/refresh` → `{ snapshot: NormalizedSnapshot }`

- [ ] **Step 1: Implement server/api/dashboard.get.ts**

```ts
import { ALL_PROVIDERS } from '../../providers/registry'
import { getCache } from '../../providers/base'

export default defineEventHandler(() => {
  const cache = getCache()
  const snapshots: Record<string, unknown> = {}
  for (const fetcher of ALL_PROVIDERS) {
    snapshots[fetcher.key] = cache.get(fetcher.key) ?? null
  }
  return { snapshots }
})
```

- [ ] **Step 2: Implement server/api/dashboard/[provider]/history.get.ts**

```ts
import { eq, and, gte, desc } from 'drizzle-orm'
import { db } from '../../../../utils/db'
import { usageSnapshots } from '../../../../db/schema'
import type { ProviderKey } from '../../../../providers/base'

export default defineEventHandler(async (event) => {
  const providerKey = getRouterParam(event, 'provider') as ProviderKey
  const query = getQuery(event)
  const days = Math.min(30, Math.max(1, Number(query.days ?? 7)))
  const since = Date.now() - days * 24 * 60 * 60 * 1000
  const rows = await db.select().from(usageSnapshots)
    .where(and(eq(usageSnapshots.providerKey, providerKey), gte(usageSnapshots.fetchedAt, since)))
    .orderBy(desc(usageSnapshots.fetchedAt))
  return { snapshots: rows }
})
```

- [ ] **Step 3: Implement server/api/providers/[provider]/refresh.post.ts**

```ts
import { getFetcher } from '../../../../providers/registry'
import { getCache, type ProviderKey, type NormalizedSnapshot } from '../../../../providers/base'
import { db } from '../../../../utils/db'
import { providerSettings, usageSnapshots } from '../../../../db/schema'
import { eq } from 'drizzle-orm'
import { decryptCredentials } from '../../../../utils/encrypt'

export default defineEventHandler(async (event): Promise<{ snapshot: NormalizedSnapshot }> => {
  const providerKey = getRouterParam(event, 'provider') as ProviderKey
  const fetcher = getFetcher(providerKey)

  const config = useRuntimeConfig()
  const encryptionKey = config.encryptionKey
  if (!encryptionKey) {
    throw createError({ statusCode: 500, statusMessage: 'NUXT_ENCRYPTION_KEY not configured' })
  }

  const rows = await db.select().from(providerSettings).where(eq(providerSettings.providerKey, providerKey))
  if (rows.length === 0) {
    throw createError({ statusCode: 404, statusMessage: `Provider ${providerKey} not configured` })
  }
  const plain = decryptCredentials(rows[0].credentials, encryptionKey)
  const creds = JSON.parse(plain)
  const snapshot = await fetcher.fetch(creds)
  await db.insert(usageSnapshots).values({
    providerKey: snapshot.providerKey,
    fetchedAt: snapshot.fetchedAt,
    usagePercent: snapshot.usagePercent,
    resetAt: snapshot.resetAt,
    windowDescription: snapshot.windowDescription,
    rawResponse: snapshot.rawResponse === null ? null : JSON.stringify(snapshot.rawResponse),
    error: snapshot.error
  })
  getCache().set(providerKey, snapshot)
  return { snapshot }
})
```

- [ ] **Step 4: Implement server/plugins/polling.ts**

```ts
import { db } from '../utils/db'
import { providerSettings } from '../db/schema'
import { eq } from 'drizzle-orm'
import { ALL_PROVIDERS } from '../providers/registry'
import type { ProviderKey, NormalizedSnapshot } from '../providers/base'
import { getCache } from '../providers/base'
import { startScheduler } from '../polling/scheduler'
import { decryptCredentials } from '../utils/encrypt'

export default defineNitroPlugin((nitroApp) => {
  const fetchers = new Map<ProviderKey, ReturnType<typeof getFetcher>>(
    ALL_PROVIDERS.map((p) => [p.key, p])
  )

  const handle = startScheduler({
    getEnabledProviders: async () => {
      const rows = await db.select().from(providerSettings).where(eq(providerSettings.enabled, true))
      return rows.map((r) => ({
        providerKey: r.providerKey as ProviderKey,
        credentials: r.credentials,
        pollIntervalSeconds: r.pollIntervalSeconds
      }))
    },
    fetchers,
    decrypt: async (payload) => {
      const key = useRuntimeConfig().encryptionKey
      if (!key) throw new Error('NUXT_ENCRYPTION_KEY not configured')
      return decryptCredentials(payload, key)
    },
    upsertSnapshot: async (snapshot: NormalizedSnapshot) => {
      await db.insert(usageSnapshots).values({
        providerKey: snapshot.providerKey,
        fetchedAt: snapshot.fetchedAt,
        usagePercent: snapshot.usagePercent,
        resetAt: snapshot.resetAt,
        windowDescription: snapshot.windowDescription,
        rawResponse: snapshot.rawResponse === null ? null : JSON.stringify(snapshot.rawResponse),
        error: snapshot.error
      })
      getCache().set(snapshot.providerKey, snapshot)
    }
  })

  nitroApp.hooks.hook('close', () => handle.stop())
})
```

(Note: `getFetcher` import is implicit via `ALL_PROVIDERS.map((p) => [p.key, p])`. Add `import { getFetcher } from '../providers/registry'` if you prefer explicit.)

Also need `import { usageSnapshots } from '../db/schema'` at the top.

- [ ] **Step 5: Verify server/utils/db.ts exists**

If `server/utils/db.ts` is missing or stale, replace with:

```ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const dbPath = process.env.DASHBOARD_DB_PATH ?? '.data/dashboard.sqlite'
mkdirSync(dirname(dbPath), { recursive: true })
const sqlite = new Database(dbPath)
sqlite.pragma('journal_mode = WAL')

export const db = drizzle(sqlite)
```

- [ ] **Step 6: Smoke-test**

Run: `NUXT_ENCRYPTION_KEY=$(printf 'a%.0s' {1..32}) npm run dev`
Then: `curl http://localhost:3000/api/dashboard`
Expected: `{"snapshots":{"anthropic":null,"openai":null,"google":null,"ollama-cloud":null,"minimax":null}}`

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Add dashboard/history/refresh endpoints + polling Nitro plugin"
```

---

## Task 16: Settings GET/PUT endpoints

**Files:**
- Create: `server/api/settings.get.ts`
- Create: `server/api/settings.put.ts`

**Interfaces:**
- `GET /api/settings` → `{ providers: PublicProviderSetting[] }` (strips credentials, returns kind)
- `PUT /api/settings` body: `{ providers: Array<{...}> }` → upserts, encrypts `credentials` if provided

- [ ] **Step 1: Implement server/api/settings.get.ts**

```ts
import { db } from '../utils/db'
import { providerSettings } from '../db/schema'

interface PublicSetting {
  providerKey: string
  enabled: boolean
  displayName: string | null
  thresholdYellow: number
  thresholdRed: number
  pollIntervalSeconds: number
  sortOrder: number
  hasCredentials: boolean
  credentialsKind: 'api-key' | 'cookie' | null
  updatedAt: number
}

export default defineEventHandler(async () => {
  const rows = await db.select().from(providerSettings)
  const providers: PublicSetting[] = rows.map((r) => {
    let kind: 'api-key' | 'cookie' | null = null
    try {
      const parts = r.credentials.split(':')
      const ctB64 = parts[2]
      const ct = Buffer.from(ctB64, 'base64')
      const decoded = JSON.parse(ct.toString('utf8'))
      kind = decoded.kind ?? null
    } catch {
      kind = null
    }
    return {
      providerKey: r.providerKey,
      enabled: r.enabled,
      displayName: r.displayName,
      thresholdYellow: r.thresholdYellow,
      thresholdRed: r.thresholdRed,
      pollIntervalSeconds: r.pollIntervalSeconds,
      sortOrder: r.sortOrder,
      hasCredentials: r.credentials.length > 0,
      credentialsKind: kind,
      updatedAt: r.updatedAt
    }
  })
  return { providers }
})
```

- [ ] **Step 2: Implement server/api/settings.put.ts**

```ts
import { db } from '../utils/db'
import { providerSettings } from '../db/schema'
import { eq } from 'drizzle-orm'
import { encryptCredentials } from '../utils/encrypt'
import { ALL_PROVIDERS } from '../providers/registry'
import type { ProviderKey } from '../providers/base'

interface PutBody {
  providers: Array<{
    providerKey: string
    enabled?: boolean
    displayName?: string | null
    credentials?: unknown
    thresholdYellow?: number
    thresholdRed?: number
    pollIntervalSeconds?: number
    sortOrder?: number
  }>
}

const VALID_KEYS = new Set<string>(ALL_PROVIDERS.map((p) => p.key))

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const encryptionKey = config.encryptionKey
  if (!encryptionKey) {
    throw createError({ statusCode: 500, statusMessage: 'NUXT_ENCRYPTION_KEY not configured' })
  }
  const body = await readBody<PutBody>(event)
  if (!body || !Array.isArray(body.providers)) {
    throw createError({ statusCode: 400, statusMessage: 'body.providers must be an array' })
  }

  const now = Date.now()
  for (const incoming of body.providers) {
    if (!VALID_KEYS.has(incoming.providerKey)) {
      throw createError({ statusCode: 400, statusMessage: `Unknown provider: ${incoming.providerKey}` })
    }
    const providerKey = incoming.providerKey as ProviderKey
    const existing = await db.select().from(providerSettings).where(eq(providerSettings.providerKey, providerKey))

    let credentials = existing[0]?.credentials ?? ''
    if (incoming.credentials !== undefined && incoming.credentials !== null) {
      const json = JSON.stringify(incoming.credentials)
      credentials = encryptCredentials(json, encryptionKey)
    }

    const values = {
      providerKey,
      enabled: incoming.enabled ?? existing[0]?.enabled ?? false,
      displayName: incoming.displayName ?? existing[0]?.displayName ?? null,
      credentials,
      thresholdYellow: incoming.thresholdYellow ?? existing[0]?.thresholdYellow ?? 25,
      thresholdRed: incoming.thresholdRed ?? existing[0]?.thresholdRed ?? 10,
      pollIntervalSeconds: incoming.pollIntervalSeconds ?? existing[0]?.pollIntervalSeconds ?? 300,
      sortOrder: incoming.sortOrder ?? existing[0]?.sortOrder ?? 0,
      createdAt: existing[0]?.createdAt ?? now,
      updatedAt: now
    }

    if (existing.length === 0) {
      await db.insert(providerSettings).values(values)
    } else {
      await db.update(providerSettings).set(values).where(eq(providerSettings.providerKey, providerKey))
    }
  }

  return { ok: true }
})
```

- [ ] **Step 3: Manual smoke-test**

Run: `NUXT_ENCRYPTION_KEY=$(printf 'a%.0s' {1..32}) npm run dev`
Then:
```bash
curl -X PUT http://localhost:3000/api/settings -H 'content-type: application/json' \
  -d '{"providers":[{"providerKey":"anthropic","enabled":true,"credentials":{"kind":"api-key","apiKey":"sk-ant-test"}}]}'
curl http://localhost:3000/api/settings
```
Expected: second response includes `anthropic` with `enabled:true`, `hasCredentials:true`, `credentialsKind:'api-key'`.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Add settings GET/PUT endpoints with credential encryption"
```

---

## Task 17: Palette CSS + pixel rendering refinements

**Files:**
- Create: `app/assets/css/palette.css`
- Create: `app/assets/css/animations.css`

- [ ] **Step 1: Create app/assets/css/palette.css**

```css
:root {
  --bg-deep: #1a2540;
  --bg-mid: #2a3a5e;
  --bg-panel: #34456b;
  --trim-gold: #d8b54a;
  --trim-gold-dark: #8a6f24;
  --trim-gold-darker: #5a4a18;
  --bar-ok: #4ac060;
  --bar-warn: #e8c040;
  --bar-crit: #d04040;
  --text-primary: #f4ecd4;
  --text-muted: #9a92a8;
  --text-error: #ff8080;
  --shadow-inset: inset 0 0 0 2px var(--trim-gold-dark), inset 0 0 0 4px var(--trim-gold-darker);
}

.panel {
  background: var(--bg-mid);
  border: 2px solid var(--trim-gold);
  box-shadow: var(--shadow-inset);
  padding: 16px;
}

.panel--inset {
  background: var(--bg-deep);
  border: 2px solid var(--trim-gold-dark);
}
```

- [ ] **Step 2: Create app/assets/css/animations.css**

```css
@keyframes blip {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}

@keyframes stat-tick {
  0% { transform: scale(1); }
  50% { transform: scale(1.18); }
  100% { transform: scale(1); }
}

@keyframes wipe-in {
  from { clip-path: inset(0 100% 0 0); }
  to   { clip-path: inset(0 0 0 0); }
}

@keyframes pulse-error {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.55; }
}

.blip { animation: blip 2s ease-in-out infinite; }
.stat-tick { animation: stat-tick 240ms ease-out; }
.wipe-in { animation: wipe-in 60ms linear; }
.pulse-error { animation: pulse-error 1.2s ease-in-out infinite; }

@media (prefers-reduced-motion: reduce) {
  .blip, .stat-tick, .wipe-in, .pulse-error { animation: none; }
}
```

- [ ] **Step 3: Wire into nuxt.config.ts css array**

Modify `nuxt.config.ts` `css` array to: `['~/assets/css/pixel.css', '~/assets/css/palette.css', '~/assets/css/animations.css']`

- [ ] **Step 4: Commit**

```bash
git add app/assets/css/ nuxt.config.ts
git commit -m "Add palette and animation CSS modules"
```

---

## Task 18: SpritePortrait + UsageBar + ProviderCard components

**Files:**
- Create: `app/components/SpritePortrait.vue`
- Create: `app/components/UsageBar.vue`
- Create: `app/components/ProviderCard.vue`
- Create: `public/sprites/placeholder.png`
- Create: `tests/unit/app/components/UsageBar.test.ts`

**Interfaces:**
- `<SpritePortrait :provider size? :bobOffset? />`
- `<UsageBar :percent :label :thresholdYellow :thresholdRed />`
- `<ProviderCard :snapshot :providerKey :displayName :tierLabel? :thresholdYellow :thresholdRed :bobOffset? />`

- [ ] **Step 1: Create placeholder sprite**

Run:
```bash
mkdir -p public/sprites
# 1x1 transparent PNG (valid base64 of smallest PNG)
node -e "require('fs').writeFileSync('public/sprites/placeholder.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==','base64'))"
```

- [ ] **Step 2: Create app/components/SpritePortrait.vue**

```vue
<script setup lang="ts">
import type { ProviderKey } from '~~/server/providers/base'

const props = defineProps<{ provider: ProviderKey; size?: number; bobOffset?: number }>()
const size = computed(() => props.size ?? 64)
const src = computed(() => `/sprites/${props.provider}.png`)
const style = computed(() => ({
  width: `${size.value}px`,
  height: `${size.value}px`,
  animationDelay: `${(props.bobOffset ?? 0) * 0.3}s`
}))
</script>

<template>
  <img
    :src="src"
    :width="size"
    :height="size"
    class="sprite blip"
    :style="style"
    alt=""
    @error="($event.target as HTMLImageElement).src = '/sprites/placeholder.png'"
  />
</template>

<style scoped>
.sprite {
  display: block;
  image-rendering: pixelated;
  object-fit: contain;
  background: var(--bg-deep);
  border: 2px solid var(--trim-gold-dark);
}
</style>
```

- [ ] **Step 3: Write failing UsageBar test**

Create `tests/unit/app/components/UsageBar.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import UsageBar from '../../../../app/components/UsageBar.vue'

describe('UsageBar', () => {
  it('uses ok class when remaining > yellow threshold', () => {
    const w = mount(UsageBar, { props: { percent: 30, label: '5h rolling', thresholdYellow: 25, thresholdRed: 10 } })
    const bar = w.find('[data-severity]')
    expect(bar.attributes('data-severity')).toBe('ok')
  })
  it('uses warn class when red <= remaining <= yellow', () => {
    const w = mount(UsageBar, { props: { percent: 60, label: '5h rolling', thresholdYellow: 25, thresholdRed: 10 } })
    expect(w.find('[data-severity]').attributes('data-severity')).toBe('warn')
  })
  it('uses crit class when remaining < red threshold', () => {
    const w = mount(UsageBar, { props: { percent: 85, label: '5h rolling', thresholdYellow: 25, thresholdRed: 10 } })
    expect(w.find('[data-severity]').attributes('data-severity')).toBe('crit')
  })
})
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npm test -- tests/unit/app/components/UsageBar.test.ts`
Expected: FAIL — component not found.

- [ ] **Step 5: Implement app/components/UsageBar.vue**

```vue
<script setup lang="ts">
const props = defineProps<{
  percent: number
  label: string
  thresholdYellow: number
  thresholdRed: number
}>()

const remaining = computed(() => Math.max(0, Math.min(100, 100 - props.percent)))

const severity = computed<'ok' | 'warn' | 'crit'>(() => {
  const r = remaining.value
  if (r < props.thresholdRed) return 'crit'
  if (r < props.thresholdYellow) return 'warn'
  return 'ok'
})

const fillPercent = computed(() => props.percent)

const segments = computed(() => {
  const total = 20
  const filled = Math.round((fillPercent.value / 100) * total)
  return Array.from({ length: total }, (_, i) => i < filled)
})
</script>

<template>
  <div class="usage-bar" :data-severity="severity">
    <div class="usage-bar__segments">
      <span
        v-for="(on, i) in segments"
        :key="i"
        class="segment"
        :class="{ 'segment--on': on }"
      />
    </div>
    <div class="usage-bar__readout">
      <span class="percent">{{ Math.round(fillPercent) }}%</span>
      <span class="label">[{{ label }}]</span>
    </div>
  </div>
</template>

<style scoped>
.usage-bar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-family: 'Press Start 2P', monospace;
  font-size: 10px;
}
.usage-bar__segments {
  display: grid;
  grid-template-columns: repeat(20, 1fr);
  gap: 2px;
  height: 18px;
  background: var(--bg-deep);
  border: 2px solid var(--trim-gold-dark);
  padding: 2px;
}
.segment { background: transparent; }
.segment--on { background: var(--bar-ok); }
.usage-bar[data-severity='warn'] .segment--on { background: var(--bar-warn); }
.usage-bar[data-severity='crit'] .segment--on { background: var(--bar-crit); }
.usage-bar__readout { display: flex; gap: 12px; color: var(--text-primary); }
.percent { color: var(--text-primary); }
.label { color: var(--text-muted); }
</style>
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npm test -- tests/unit/app/components/UsageBar.test.ts`
Expected: PASS.

- [ ] **Step 7: Implement app/components/ProviderCard.vue**

```vue
<script setup lang="ts">
import type { NormalizedSnapshot, ProviderKey } from '~~/server/providers/base'

const props = defineProps<{
  snapshot: NormalizedSnapshot | null
  providerKey: ProviderKey
  displayName: string
  tierLabel?: string | null
  thresholdYellow: number
  thresholdRed: number
  bobOffset?: number
}>()

const errorState = computed(() => !!props.snapshot?.error)
const errorMessage = computed(() => props.snapshot?.error ?? '')
const showCookieExpired = computed(() =>
  errorState.value && /cookie expired|re-paste/i.test(errorMessage.value)
)

const percent = computed(() => {
  if (errorState.value) return 0
  return props.snapshot?.usagePercent ?? 0
})
const windowLabel = computed(() => props.snapshot?.windowDescription ?? 'no data')
const resetAt = computed(() => props.snapshot?.resetAt ?? null)

const resetText = computed(() => {
  if (!resetAt.value) return ''
  const ms = resetAt.value - Date.now()
  if (ms <= 0) return 'resetting'
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  return h > 0 ? `Resets ${h}h${m.toString().padStart(2, '0')}m` : `Resets ${m}m`
})
</script>

<template>
  <article class="card panel wipe-in" :data-provider="providerKey">
    <header class="card__head">
      <SpritePortrait :provider="providerKey" :bob-offset="bobOffset ?? 0" />
      <div class="card__title">
        <div class="card__name">{{ displayName }}</div>
        <div v-if="tierLabel" class="card__tier">{{ tierLabel }}</div>
      </div>
    </header>

    <div v-if="showCookieExpired" class="card__error pulse-error">
      COOKIE EXPIRED — RE-PASTE IN SETTINGS
    </div>
    <div v-else-if="errorState" class="card__error">
      {{ errorMessage }}
    </div>

    <UsageBar
      v-if="!errorState"
      :percent="percent"
      :label="windowLabel"
      :threshold-yellow="thresholdYellow"
      :threshold-red="thresholdRed"
    />

    <footer v-if="!errorState && resetText" class="card__reset">
      {{ resetText }}
    </footer>
  </article>
</template>

<style scoped>
.card {
  display: grid;
  grid-template-columns: 80px 1fr;
  grid-template-rows: auto auto auto;
  grid-column-gap: 16px;
  grid-row-gap: 8px;
  align-items: center;
  padding: 12px 16px;
}
.card__head { grid-column: 1; grid-row: 1 / span 3; }
.card__title { grid-column: 2; grid-row: 1; }
.card__name {
  font-size: 18px;
  color: var(--trim-gold);
  text-shadow: 2px 2px 0 var(--trim-gold-dark);
}
.card__tier { font-size: 10px; color: var(--text-muted); margin-top: 4px; }
.card__reset { grid-column: 2; grid-row: 3; color: var(--text-muted); font-size: 10px; }
.card__error {
  grid-column: 2; grid-row: 2;
  color: var(--text-error);
  font-size: 10px;
}
</style>
```

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "Add SpritePortrait, UsageBar, ProviderCard components"
```

---

## Task 19: Dashboard page (party status screen + empty state)

**Files:**
- Create: `app/composables/useDashboard.ts`
- Create: `app/pages/dashboard.vue`
- Create: `app/components/EmptyState.vue`

**Interfaces:**
- `useDashboard()` returns `{ snapshots, lastUpdated, refresh, refreshOne }`

- [ ] **Step 1: Implement app/composables/useDashboard.ts**

```ts
import type { NormalizedSnapshot, ProviderKey } from '~~/server/providers/base'

type SnapshotMap = Partial<Record<ProviderKey, NormalizedSnapshot | null>>

export function useDashboard() {
  const snapshots = useState<SnapshotMap>('dashboard-snapshots', () => ({}))
  const lastUpdated = useState<number | null>('dashboard-last-updated', () => null)

  async function refresh() {
    const res = await $fetch<{ snapshots: SnapshotMap }>('/api/dashboard')
    snapshots.value = res.snapshots
    lastUpdated.value = Date.now()
  }

  async function refreshOne(key: ProviderKey) {
    const res = await $fetch<{ snapshot: NormalizedSnapshot }>(`/api/providers/${key}/refresh`, { method: 'POST' })
    snapshots.value = { ...snapshots.value, [key]: res.snapshot }
  }

  return { snapshots, lastUpdated, refresh, refreshOne }
}
```

- [ ] **Step 2: Implement app/components/EmptyState.vue**

```vue
<script setup lang="ts">
defineEmits<{ (e: 'go-settings'): void }>()
</script>

<template>
  <div class="empty panel">
    <div class="empty__title">NO PROVIDERS CONFIGURED</div>
    <button class="empty__btn" @click="$emit('go-settings')">→ GO TO SETTINGS</button>
  </div>
</template>

<style scoped>
.empty {
  display: grid;
  place-items: center;
  gap: 24px;
  height: 100%;
}
.empty__title { font-size: 24px; color: var(--text-primary); }
.empty__btn {
  font-family: 'Press Start 2P', monospace;
  font-size: 14px;
  background: var(--bg-deep);
  color: var(--trim-gold);
  border: 2px solid var(--trim-gold);
  padding: 16px 24px;
  cursor: pointer;
}
.empty__btn:hover { background: var(--bg-panel); }
</style>
```

- [ ] **Step 3: Implement app/composables/useSettings.ts (stub)**

Create `app/composables/useSettings.ts` (full version arrives in Task 21):

```ts
import type { ProviderKey } from '~~/server/providers/base'

interface PublicSetting {
  providerKey: ProviderKey
  enabled: boolean
  displayName: string | null
  thresholdYellow: number
  thresholdRed: number
  pollIntervalSeconds: number
  sortOrder: number
  hasCredentials: boolean
  credentialsKind: 'api-key' | 'cookie' | null
  updatedAt: number
}

export function useSettings() {
  const providers = useState<PublicSetting[]>('settings-providers', () => [])
  async function load() {
    const res = await $fetch<{ providers: PublicSetting[] }>('/api/settings')
    providers.value = res.providers
  }
  return { providers, load }
}
```

- [ ] **Step 4: Implement app/pages/dashboard.vue**

```vue
<script setup lang="ts">
import type { ProviderKey } from '~~/server/providers/base'
import { ALL_PROVIDERS, PROVIDER_DISPLAY_ORDER } from '~~/server/providers/registry'

definePageMeta({ middleware: [] })

const { snapshots, lastUpdated, refresh, refreshOne } = useDashboard()
const { providers: providerSettings, load: loadSettings } = useSettings()

const enabledKeys = computed<ProviderKey[]>(() =>
  PROVIDER_DISPLAY_ORDER.filter((k) => snapshots.value[k])
)

const lastUpdatedText = computed(() => {
  if (!lastUpdated.value) return 'never'
  const d = new Date(lastUpdated.value)
  return d.toLocaleTimeString()
})

let timer: ReturnType<typeof setInterval> | null = null
onMounted(async () => {
  await loadSettings()
  await refresh()
  timer = setInterval(refresh, 30_000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

function onSettingsClick() { navigateTo('/settings') }
function onRefreshAll() { refresh() }

function cardProps(key: ProviderKey) {
  const fetcher = ALL_PROVIDERS.find((p) => p.key === key)!
  const ps = providerSettings.value.find((p) => p.providerKey === key)
  const idx = PROVIDER_DISPLAY_ORDER.indexOf(key)
  return {
    snapshot: snapshots.value[key] ?? null,
    providerKey: key,
    displayName: fetcher.displayName,
    tierLabel: null,
    thresholdYellow: ps?.thresholdYellow ?? 25,
    thresholdRed: ps?.thresholdRed ?? 10,
    bobOffset: idx
  }
}
</script>

<template>
  <div class="layout">
    <header class="header">
      <div class="header__brand">AI LIMITS</div>
      <div class="header__actions">
        <button class="iconbtn" aria-label="Settings" @click="onSettingsClick">⚙</button>
        <button class="iconbtn" aria-label="Refresh" @click="onRefreshAll">↻</button>
        <span class="header__last">last: {{ lastUpdatedText }}</span>
      </div>
    </header>

    <main class="main">
      <EmptyState v-if="enabledKeys.length === 0" @go-settings="onSettingsClick" />
      <div v-else class="cards">
        <NuxtLink
          v-for="key in enabledKeys"
          :key="key"
          :to="`/dashboard/${key}`"
          class="card-link"
        >
          <ProviderCard v-bind="cardProps(key)" />
        </NuxtLink>
      </div>
    </main>

    <footer class="footer">
      <span>Next refresh in &lt; 5 min</span>
      <span>{{ enabledKeys.length }} provider{{ enabledKeys.length === 1 ? '' : 's' }} enabled</span>
    </footer>
  </div>
</template>

<style scoped>
.layout { display: grid; grid-template-rows: 60px 1fr 40px; height: 100%; }
.header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 24px; background: var(--bg-mid);
  border-bottom: 2px solid var(--trim-gold);
}
.header__brand { font-size: 18px; color: var(--trim-gold); text-shadow: 2px 2px 0 var(--trim-gold-dark); }
.header__actions { display: flex; align-items: center; gap: 12px; }
.header__last { color: var(--text-muted); font-size: 10px; }
.iconbtn {
  font-family: 'Press Start 2P', monospace; font-size: 14px;
  background: var(--bg-deep); color: var(--trim-gold);
  border: 2px solid var(--trim-gold-dark); padding: 4px 8px; cursor: pointer;
}
.main { padding: 16px; overflow: hidden; }
.cards { display: grid; grid-template-rows: repeat(auto-fit, minmax(0, 1fr)); gap: 12px; height: 100%; }
.card-link { text-decoration: none; color: inherit; display: block; }
.footer {
  display: flex; justify-content: space-between; padding: 0 24px;
  background: var(--bg-mid); border-top: 2px solid var(--trim-gold);
  color: var(--text-muted); font-size: 10px; align-items: center;
}
</style>
```

- [ ] **Step 5: Manual verify**

Run: `NUXT_ENCRYPTION_KEY=$(printf 'a%.0s' {1..32}) npm run dev`
Open: `http://localhost:3000/dashboard`
Expected: empty-state dialog with `→ GO TO SETTINGS`. (Settings route 404s until Task 21.)

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Add dashboard page with empty state and provider card grid"
```

---

## Task 20: Drill-in page + HistorySparkline

**Files:**
- Create: `app/components/HistorySparkline.vue`
- Create: `app/pages/dashboard/[provider].vue`

- [ ] **Step 1: Implement app/components/HistorySparkline.vue**

```vue
<script setup lang="ts">
const props = defineProps<{ points: Array<{ t: number; v: number }>; width?: number; height?: number }>()
const W = computed(() => props.width ?? 700)
const H = computed(() => props.height ?? 80)

const path = computed(() => {
  if (props.points.length === 0) return ''
  const sorted = [...props.points].sort((a, b) => a.t - b.t)
  const minT = sorted[0].t
  const maxT = sorted[sorted.length - 1].t
  const range = maxT - minT || 1
  return sorted.map((p, i) => {
    const x = ((p.t - minT) / range) * W.value
    const y = H.value - (p.v / 100) * H.value
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
})
</script>

<template>
  <svg :viewBox="`0 0 ${W} ${H}`" :width="W" :height="H" class="spark">
    <path v-if="path" :d="path" stroke="var(--trim-gold)" stroke-width="2" fill="none" />
    <line :x1="0" :y1="H" :x2="W" :y2="H" stroke="var(--trim-gold-dark)" stroke-width="1" />
  </svg>
</template>

<style scoped>
.spark { display: block; background: var(--bg-deep); border: 2px solid var(--trim-gold-dark); }
</style>
```

- [ ] **Step 2: Implement app/pages/dashboard/[provider].vue**

```vue
<script setup lang="ts">
import type { ProviderKey, NormalizedSnapshot } from '~~/server/providers/base'
import { getFetcher } from '~~/server/providers/registry'

definePageMeta({ middleware: [] })

const route = useRoute()
const key = computed(() => route.params.provider as ProviderKey)
const fetcher = computed(() => getFetcher(key.value))

const { snapshots, refreshOne } = useDashboard()
const snapshot = computed<NormalizedSnapshot | null>(() => snapshots.value[key.value] ?? null)

interface HistoryRow { fetchedAt: number; usagePercent: number }
const history = ref<HistoryRow[]>([])

async function loadHistory() {
  const res = await $fetch<{ snapshots: HistoryRow[] }>(`/api/dashboard/${key.value}/history?days=7`)
  history.value = res.snapshots.reverse()
}

async function refreshBoth() {
  await refreshOne(key.value)
  await loadHistory()
}

onMounted(async () => {
  await loadHistory()
  if (!snapshot.value) await refreshOne(key.value)
})

const points = computed(() => history.value.map((r) => ({ t: r.fetchedAt, v: r.usagePercent })))

const rawJson = computed(() => {
  if (!snapshot.value?.rawResponse) return ''
  try { return JSON.stringify(snapshot.value.rawResponse, null, 2) } catch { return '' }
})

function onBack() { navigateTo('/dashboard') }
function onEsc(e: KeyboardEvent) { if (e.key === 'Escape') onBack() }
onMounted(() => window.addEventListener('keydown', onEsc))
onBeforeUnmount(() => window.removeEventListener('keydown', onEsc))
</script>

<template>
  <div class="drill">
    <div class="drill__scrim" @click="onBack" />
    <div class="drill__panel panel">
      <header class="drill__head">
        <SpritePortrait :provider="key" :size="96" />
        <div>
          <div class="drill__name">{{ fetcher.displayName }}</div>
          <button class="drill__back" @click="onBack">← BACK</button>
        </div>
        <button class="drill__refresh" @click="refreshBoth">↻ REFRESH</button>
      </header>

      <section v-if="snapshot && !snapshot.error" class="drill__primary">
        <UsageBar
          :percent="snapshot.usagePercent"
          :label="snapshot.windowDescription ?? ''"
          :threshold-yellow="25"
          :threshold-red="10"
        />
      </section>
      <section v-else-if="snapshot?.error" class="drill__error">
        {{ snapshot.error }}
      </section>

      <section class="drill__history">
        <div class="drill__section-title">7-DAY HISTORY</div>
        <HistorySparkline :points="points" />
      </section>

      <details class="drill__raw">
        <summary>RAW RESPONSE</summary>
        <pre>{{ rawJson }}</pre>
      </details>
    </div>
  </div>
</template>

<style scoped>
.drill { position: relative; width: 100%; height: 100%; display: grid; place-items: center; }
.drill__scrim { position: absolute; inset: 0; background: rgba(0,0,0,0.6); }
.drill__panel {
  position: relative;
  width: 960px; max-width: 100%;
  display: grid; gap: 16px; padding: 24px;
}
.drill__head { display: grid; grid-template-columns: auto 1fr auto; gap: 16px; align-items: center; }
.drill__name { font-size: 22px; color: var(--trim-gold); }
.drill__back, .drill__refresh {
  font-family: 'Press Start 2P', monospace; font-size: 10px;
  background: var(--bg-deep); color: var(--trim-gold);
  border: 2px solid var(--trim-gold-dark); padding: 8px 12px; cursor: pointer;
}
.drill__section-title { font-size: 10px; color: var(--text-muted); margin-bottom: 8px; }
.drill__error { color: var(--text-error); }
.drill__raw pre {
  background: var(--bg-deep);
  border: 2px solid var(--trim-gold-dark);
  padding: 12px;
  font-size: 10px;
  max-height: 240px;
  overflow: auto;
  color: var(--text-primary);
}
</style>
```

- [ ] **Step 3: Manual verify**

Run: dev server. With one provider configured and a successful snapshot, clicking its card opens the drill-in. Esc / ← BACK returns. Sparkline renders (may be empty until second poll cycle).

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Add drill-in page with sparkline, raw response viewer, esc-to-close"
```

---

## Task 21: Settings page

**Files:**
- Create: `app/pages/settings.vue`
- Modify: `app/composables/useSettings.ts`

- [ ] **Step 1: Replace app/composables/useSettings.ts with full version**

```ts
import type { ProviderKey } from '~~/server/providers/base'

interface PublicSetting {
  providerKey: ProviderKey
  enabled: boolean
  displayName: string | null
  thresholdYellow: number
  thresholdRed: number
  pollIntervalSeconds: number
  sortOrder: number
  hasCredentials: boolean
  credentialsKind: 'api-key' | 'cookie' | null
  updatedAt: number
}

interface DraftProvider extends PublicSetting {
  credentialsInput: string
}

export function useSettings() {
  const providers = useState<PublicSetting[]>('settings-providers', () => [])
  const drafts = useState<Record<string, DraftProvider>>('settings-drafts', () => ({}))
  const lastTestResult = useState<Record<string, { ok: boolean; reason?: string } | null>>('settings-test', () => ({}))

  async function load() {
    const res = await $fetch<{ providers: PublicSetting[] }>('/api/settings')
    providers.value = res.providers
    for (const p of res.providers) {
      drafts.value[p.providerKey] = { ...p, credentialsInput: '' }
    }
  }

  async function save() {
    const body = {
      providers: Object.values(drafts.value).map((d) => ({
        providerKey: d.providerKey,
        enabled: d.enabled,
        displayName: d.displayName,
        credentials: d.credentialsInput ? (d.credentialsKind === 'cookie'
          ? { kind: 'cookie', cookieHeader: d.credentialsInput }
          : { kind: 'api-key', apiKey: d.credentialsInput }) : undefined,
        thresholdYellow: d.thresholdYellow,
        thresholdRed: d.thresholdRed,
        pollIntervalSeconds: d.pollIntervalSeconds,
        sortOrder: d.sortOrder
      }))
    }
    await $fetch('/api/settings', { method: 'PUT', body })
    await load()
  }

  async function testConnection(key: ProviderKey) {
    try {
      await $fetch(`/api/providers/${key}/refresh`, { method: 'POST' })
      lastTestResult.value[key] = { ok: true }
    } catch (e) {
      lastTestResult.value[key] = { ok: false, reason: e instanceof Error ? e.message : String(e) }
    }
  }

  return { providers, drafts, lastTestResult, load, save, testConnection }
}
```

- [ ] **Step 2: Implement app/pages/settings.vue**

```vue
<script setup lang="ts">
import type { ProviderKey } from '~~/server/providers/base'
import { ALL_PROVIDERS } from '~~/server/providers/registry'

definePageMeta({ middleware: [] })

const { drafts, load, save, testConnection, lastTestResult } = useSettings()
onMounted(load)

const dirty = computed(() => Object.values(drafts.value).length > 0)

const credentialFieldFor = (kind: 'api-key' | 'cookie' | null) => {
  if (kind === 'cookie') return { type: 'textarea', placeholder: 'Cookie: session=…', label: 'Cookie Header' }
  return { type: 'text', placeholder: 'API key / OAuth token', label: 'API Key / OAuth Token' }
}

function update(key: string, patch: Partial<{
  enabled: boolean
  displayName: string | null
  credentialsInput: string
  thresholdYellow: number
  thresholdRed: number
  sortOrder: number
}>) {
  drafts.value[key] = { ...drafts.value[key], ...patch }
}
</script>

<template>
  <div class="settings">
    <header class="settings__head">
      <div class="settings__title">SETTINGS</div>
      <NuxtLink to="/dashboard" class="settings__back">← BACK</NuxtLink>
    </header>

    <main class="settings__body">
      <article
        v-for="fetcher in ALL_PROVIDERS"
        :key="fetcher.key"
        class="provider panel"
      >
        <header class="provider__head">
          <SpritePortrait :provider="fetcher.key" :size="48" />
          <div>
            <div class="provider__name">{{ fetcher.displayName }}</div>
            <div class="provider__key">{{ fetcher.key }}</div>
          </div>
          <label class="provider__toggle">
            <input
              type="checkbox"
              :checked="drafts[fetcher.key]?.enabled ?? false"
              @change="update(fetcher.key, { enabled: ($event.target as HTMLInputElement).checked })"
            />
            <span>{{ drafts[fetcher.key]?.enabled ? 'ENABLED' : 'DISABLED' }}</span>
          </label>
        </header>

        <div class="provider__fields">
          <label class="field">
            <span>Display name (optional)</span>
            <input
              type="text"
              :value="drafts[fetcher.key]?.displayName ?? ''"
              @input="update(fetcher.key, { displayName: ($event.target as HTMLInputElement).value || null })"
            />
          </label>
          <label class="field">
            <span>{{ credentialFieldFor(drafts[fetcher.key]?.credentialsKind ?? null).label }}</span>
            <textarea
              v-if="credentialFieldFor(drafts[fetcher.key]?.credentialsKind ?? null).type === 'textarea'"
              rows="3"
              :placeholder="credentialFieldFor(drafts[fetcher.key]?.credentialsKind ?? null).placeholder"
              :value="drafts[fetcher.key]?.credentialsInput ?? ''"
              @input="update(fetcher.key, { credentialsInput: ($event.target as HTMLTextAreaElement).value })"
            />
            <input
              v-else
              type="password"
              :placeholder="credentialFieldFor(drafts[fetcher.key]?.credentialsKind ?? null).placeholder"
              :value="drafts[fetcher.key]?.credentialsInput ?? ''"
              @input="update(fetcher.key, { credentialsInput: ($event.target as HTMLInputElement).value })"
            />
            <small v-if="drafts[fetcher.key]?.hasCredentials" class="field__hint">
              Already saved ({{ drafts[fetcher.key]?.credentialsKind }}). Leave blank to keep.
            </small>
          </label>
          <div class="field-row">
            <label class="field">
              <span>Yellow &lt;</span>
              <input
                type="number" min="1" max="99"
                :value="drafts[fetcher.key]?.thresholdYellow ?? 25"
                @input="update(fetcher.key, { thresholdYellow: Number(($event.target as HTMLInputElement).value) })"
              />
            </label>
            <label class="field">
              <span>Red &lt;</span>
              <input
                type="number" min="1" max="99"
                :value="drafts[fetcher.key]?.thresholdRed ?? 10"
                @input="update(fetcher.key, { thresholdRed: Number(($event.target as HTMLInputElement).value) })"
              />
            </label>
          </div>
          <div class="provider__actions">
            <button class="btn" @click="testConnection(fetcher.key)">TEST CONNECTION</button>
            <span v-if="lastTestResult[fetcher.key]" :class="['test-result', lastTestResult[fetcher.key]?.ok ? 'test-result--ok' : 'test-result--bad']">
              {{ lastTestResult[fetcher.key]?.ok ? 'OK' : lastTestResult[fetcher.key]?.reason }}
            </span>
          </div>
        </div>
      </article>
    </main>

    <footer class="settings__foot">
      <button class="btn btn--primary" :disabled="!dirty" @click="save">SAVE</button>
    </footer>
  </div>
</template>

<style scoped>
.settings { display: grid; grid-template-rows: 60px 1fr 60px; height: 100%; }
.settings__head {
  display: flex; justify-content: space-between; align-items: center;
  padding: 0 24px; background: var(--bg-mid); border-bottom: 2px solid var(--trim-gold);
}
.settings__title { font-size: 18px; color: var(--trim-gold); }
.settings__back { color: var(--trim-gold); text-decoration: none; font-size: 10px; }
.settings__body {
  padding: 16px; display: grid; grid-template-columns: repeat(auto-fit, minmax(540px, 1fr));
  gap: 12px; overflow: auto; align-content: start;
}
.provider { display: grid; gap: 12px; }
.provider__head { display: grid; grid-template-columns: 56px 1fr auto; gap: 12px; align-items: center; }
.provider__name { font-size: 14px; color: var(--trim-gold); }
.provider__key { font-size: 9px; color: var(--text-muted); }
.provider__toggle { display: flex; align-items: center; gap: 8px; font-size: 10px; }
.provider__fields { display: grid; gap: 8px; }
.field { display: grid; gap: 4px; font-size: 10px; color: var(--text-muted); }
.field input, .field textarea {
  font-family: 'Press Start 2P', monospace;
  font-size: 10px;
  background: var(--bg-deep);
  color: var(--text-primary);
  border: 2px solid var(--trim-gold-dark);
  padding: 6px 8px;
}
.field__hint { color: var(--text-muted); font-size: 9px; }
.field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.provider__actions { display: flex; align-items: center; gap: 12px; }
.btn {
  font-family: 'Press Start 2P', monospace;
  font-size: 10px;
  background: var(--bg-deep); color: var(--trim-gold);
  border: 2px solid var(--trim-gold-dark); padding: 8px 12px; cursor: pointer;
}
.btn--primary { background: var(--trim-gold-dark); color: var(--bg-deep); }
.btn:disabled { opacity: 0.4; cursor: not-allowed; }
.test-result--ok { color: var(--bar-ok); font-size: 10px; }
.test-result--bad { color: var(--text-error); font-size: 10px; }
.settings__foot { display: flex; justify-content: center; align-items: center; background: var(--bg-mid); border-top: 2px solid var(--trim-gold); }
</style>
```

- [ ] **Step 3: Manual verify**

Navigate to `/settings`. Toggle a provider, paste a test credential, click TEST CONNECTION (expect error with fake key), SAVE. Reload — provider is now enabled.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Add settings page with per-provider config cards"
```

---

## Task 22: E2E test (Playwright) + manual QA checklist

**Files:**
- Create: `playwright.config.ts`
- Create: `tests/e2e/dashboard.spec.ts`

- [ ] **Step 1: Create playwright.config.ts**

```ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:3000',
    viewport: { width: 1280, height: 720 }
  },
  webServer: {
    command: 'NUXT_ENCRYPTION_KEY=' + 'a'.repeat(32) + ' npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 60_000
  }
})
```

- [ ] **Step 2: Create tests/e2e/dashboard.spec.ts**

```ts
import { test, expect } from '@playwright/test'

test('empty state shows when no providers are configured', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page.getByText('NO PROVIDERS CONFIGURED')).toBeVisible()
  await expect(page.getByText('→ GO TO SETTINGS')).toBeVisible()
})

test('settings page lists all five providers', async ({ page }) => {
  await page.goto('/settings')
  for (const name of ['CLAUDE', 'OPENAI', 'GEMINI', 'OLLAMA', 'MINIMAX']) {
    await expect(page.getByText(name).first()).toBeVisible()
  }
})
```

- [ ] **Step 3: Install Playwright browser**

Run: `npx playwright install chromium`
Expected: downloads Chromium.

- [ ] **Step 4: Run E2E**

Run: `npm run test:e2e`
Expected: both tests pass (server boots, empty state + settings page render).

- [ ] **Step 5: Manual QA checklist**

After implementation:
- [ ] Paste real Claude OAuth token (or test with Anthropic OAuth if you have it); verify usage shows.
- [ ] Paste real OpenAI key; verify RPM/TPM bars populate.
- [ ] Paste real Gemini key; verify RPM bar populates.
- [ ] Paste Ollama Cloud cookie from Chrome DevTools; verify session + weekly % show.
- [ ] Paste MiniMax subscription key; verify probe returns and shows RPM/ITPM+OTPM.
- [ ] Wait 5+ minutes; confirm polling tick writes new snapshots to `usage_snapshots`.
- [ ] Open drill-in for any provider; verify sparkline + raw JSON viewer.
- [ ] Click ← BACK or press Esc; verify return to dashboard.
- [ ] Kill server, restart; verify cache rebuilds from DB on next poll.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Add E2E tests + manual QA checklist"
```

---

## Self-Review

**Spec coverage:**
- ✅ Auth removed → Task 1
- ✅ Schema → Task 2
- ✅ Encryption → Task 3
- ✅ Provider base + headline selection → Task 4
- ✅ HTML parser (Ollama + MiniMax cookie) → Task 5
- ✅ Probe headers (OpenAI + Gemini + Anthropic fallback) → Task 6
- ✅ Anthropic OAuth → Task 7
- ✅ All 5 providers → Tasks 8-12
- ✅ Registry → Task 13
- ✅ Polling scheduler → Task 14
- ✅ API endpoints (dashboard, history, refresh, settings) → Tasks 15-16
- ✅ Palette + pixel CSS → Task 17
- ✅ Components (SpritePortrait, UsageBar, ProviderCard) → Task 18
- ✅ Dashboard page + empty state → Task 19
- ✅ Drill-in + sparkline → Task 20
- ✅ Settings page → Task 21
- ✅ E2E + manual QA → Task 22

**Type consistency check:**
- `ProviderKey` defined in Task 4; used in Tasks 5-13, 15, 18, 19, 20, 21.
- `NormalizedSnapshot` defined Task 4; used in Tasks 8-12, 14, 15, 18, 19.
- `selectHeadline` signature `(windows: WindowCandidate[]) => WindowCandidate` matches calls in Tasks 8, 9, 10.
- `runOnePollCycle(deps)` signature consistent between Task 14 implementation and the Nitro plugin in Task 15.
- `encryptCredentials` signature `(plaintext, passphrase) => string` consistent across Task 3, 15, 16, 21.

**Placeholders:** none — every code block is the actual code.

**Scope:** Single coherent feature; 22 tasks fits a single plan (each task is independently testable). No decomposition needed.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-23-ai-provider-limit-dashboard.md`. Two execution options:

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?

