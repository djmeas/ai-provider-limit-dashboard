# AI Provider Limit Dashboard — Design

**Date:** 2026-06-23
**Status:** Approved (pending spec review)
**Target:** Personal dashboard for monitoring AI provider rate-limit utilization, designed for a 7" 1280×720 desk display.

## Purpose

A glanceable, always-on dashboard that surfaces how close you are to rate-limit ceilings across the AI providers you actually use. Optimized for "look at it from across the room" usage: the FF6-style party screen shows every enabled provider simultaneously, so a single glance answers "am I throttled anywhere?".

## Goals & Non-Goals

**Goals**
- Single-screen visibility of usage across all enabled providers
- JRPG-inspired visual identity (16-bit SNES, FF6 palette) that makes the dashboard feel like a thing you want on your desk
- Auth-free (LAN-only) so a small device can run it without ceremony
- Historical sparkline per provider for "am I trending up?"
- Provider-API-only data — no manual entry

**Non-Goals (MVP)**
- Public internet exposure / auth / multi-user
- Sound effects (display-on-desk context, would be annoying)
- Cross-device responsive layout (locked to 1280×720)
- Adding new providers via UI (add via code)
- Provider-specific rich detail (sparkline + raw JSON is enough)
- Notifications (browser push, email) — the dashboard is the alert surface

## User Experience

### Primary view: party status screen (`/dashboard`)

If no providers are enabled (first-run state), the dashboard shows a centered dialog box: `NO PROVIDERS CONFIGURED` with a single `→ GO TO SETTINGS` button. Clicking navigates to `/settings`.

When providers are enabled, all are visible simultaneously. Vertical stack of cards filling 1280×720, with header and footer chrome strips. Each card has:
- Sprite portrait (64×64, integer-scaled, idle-bobbing animation)
- Name + tier line (e.g., `CLAUDE  TIER 1`, `MINIMAX  PLUS`). Anthropic's tier label is derived from OAuth credentials' `rateLimitTier` if present; otherwise from inspecting the ITPM limit thresholds. Treated as informational, not authoritative.
- Segmented bar with color-shift (green/yellow/red at the chosen thresholds)
- Numeric `usagePercent` + window label + reset countdown

Card height auto-fits: with 5 enabled providers ≈110px per card; with 3 ≈190px. Drill-in opens on click.

### Drill-in view (`/dashboard/[provider]`)

CT-style menu over the dimmed party screen:
- Large sprite + name + tier
- Primary bar (full-size, ~360px wide)
- Secondary bar if available (e.g., weekly alongside 5h)
- 7-day history sparkline (~700×80 SVG)
- Collapsed raw API response viewer
- `← BACK` button (also Esc key)

### Settings (`/settings`)

Per-provider config cards with enable/disable toggle, credentials field (typed per provider), thresholds, sort order, test-connection button. Single SAVE button at bottom.

## Visual Identity

- **Reference:** 16-bit SNES, FF6 main menu
- **Palette:** slate blue background, warm gold trim, FF6 bar colors (green/yellow/red)
- **Font:** Press Start 2P, self-hosted via `@nuxt/fonts`
- **Animations:** idle sprite blip (staggered), stat-change tick on number, CRT-wipe on card enter/reorder. No screen shake.
- **Render mode:** viewport locked at 1280×720, `image-rendering: pixelated`, integer pixel scaling only. No responsive layout.

## Architecture

```
server/
├── providers/
│   ├── base.ts                  # ProviderFetcher interface + NormalizedSnapshot type
│   ├── registry.ts              # list of enabled fetchers
│   ├── anthropic.ts             # Claude (OAuth → web scrape → probe headers)
│   ├── openai.ts                # OpenAI (probe headers → /v1/usage admin)
│   ├── google.ts                # Gemini (probe headers)
│   ├── ollama-cloud.ts          # Ollama Cloud (cookie scrape of /settings)
│   ├── minimax.ts               # MiniMax Token Plan (cookie scrape → anthropic-compatible probe)
│   ├── anthropic-oauth-usage.ts # shared OAuth usage API call shape
│   ├── anthropic-compatible-usage.ts  # shared shape used by Anthropic + MiniMax
│   ├── html-usage-parser.ts     # shared HTML scrape utility (Ollama + MiniMax)
│   └── probe-headers.ts         # shared probe-and-parse-headers utility (Anthropic fallback + OpenAI + Gemini)
├── polling/
│   └── scheduler.ts             # 5-min loop, per-provider stagger, retry/backoff
├── utils/
│   └── encrypt.ts               # AES-256-GCM credential encryption
├── db/
│   ├── schema.ts                # +usage_snapshots, +provider_settings
│   └── migrations/
└── api/
    ├── dashboard.get.ts
    ├── dashboard/[provider]/history.get.ts
    ├── providers/[provider]/refresh.post.ts
    └── settings.get.ts / .put.ts
```

**Data flow (every 5 min):**
1. `scheduler.ts` iterates enabled providers, staggered 1–2s each
2. Each fetcher's `fetch(credentials)` returns a `NormalizedSnapshot`
3. Snapshot upserted to `usage_snapshots`; latest also cached in module memory for the API
4. Manual `/api/providers/[provider]/refresh` runs the same flow for one provider on demand

## Data Model

Two new SQLite tables on top of the existing schema:

```ts
// provider_settings — one row per configured provider
{
  id: integer primary key,
  providerKey: text unique,        // 'anthropic' | 'openai' | 'google' | 'ollama-cloud' | 'minimax'
  enabled: integer (boolean),
  displayName: text,               // optional label override
  credentials: text,               // AES-256-GCM encrypted JSON
  thresholdYellow: real default 25,
  thresholdRed: real default 10,
  pollIntervalSeconds: integer default 300,
  sortOrder: integer,
  createdAt: integer (unix ms),
  updatedAt: integer (unix ms)
}

// usage_snapshots — append-only history
{
  id: integer primary key,
  providerKey: text,
  fetchedAt: integer (unix ms),
  usagePercent: real,              // 0..100, higher = closer to limit
  resetAt: integer (unix ms) null,
  windowDescription: text null,    // '5h rolling' | 'weekly' | 'RPM' | ...
  rawResponse: text,               // JSON for debugging
  error: text null                 // null on success; error message on failure
}
```

**Index:** `(providerKey, fetchedAt desc)`.

**Encryption key:** derived from new env var `NUXT_ENCRYPTION_KEY` (PBKDF2 + per-row salt). This is a new variable; the template's `NUXT_SESSION_PASSWORD` is removed along with auth. `.env.example` documents `NUXT_ENCRYPTION_KEY` as required (32+ chars).

**Seed:** no providers enabled on first run. User enables via settings UI.

## Provider Interface

```ts
export type ProviderKey = 'anthropic' | 'openai' | 'google' | 'ollama-cloud' | 'minimax'

export interface NormalizedSnapshot {
  providerKey: ProviderKey
  fetchedAt: number
  usagePercent: number             // 0..100, higher = closer to limit
  resetAt: number | null
  windowDescription: string | null
  rawResponse: unknown
  error: string | null
}

export interface ProviderFetcher {
  key: ProviderKey
  displayName: string
  fetch(credentials: ProviderCredentials): Promise<NormalizedSnapshot>
  validateCredentials(credentials: ProviderCredentials): { ok: boolean; reason?: string }
}

export type ProviderCredentials =
  | { kind: 'api-key'; apiKey: string; baseUrl?: string }
  | { kind: 'cookie'; cookieHeader: string }
```

**Headline selection rule:** when a fetcher gets multiple windows (e.g., 5h AND weekly), `usagePercent` = the highest of all windows (most restrictive). `windowDescription` = label of the dominant window; longer windows win ties (weekly > 5h > per-minute).

## Per-Provider Source Priority

| Provider | Primary | Fallback 1 | Fallback 2 |
|---|---|---|---|
| Anthropic | OAuth usage API (`fiveHour` + `sevenDay` in one response; needs `user:profile` scope) | claude.ai cookie scrape of `/settings/usage` (5h + weekly bars) | Synthetic probe + `anthropic-ratelimit-*` headers (RPM/ITPM/OTPM) |
| OpenAI | `x-ratelimit-*-remaining` headers from `GET /v1/models` | Admin `/v1/usage` endpoint if admin key | — |
| Google Gemini | `x-ratelimit-*` headers from a probe `generateContent` (maxOutputTokens: 1) | — | — |
| Ollama Cloud | Cookie scrape of `https://ollama.com/settings` (parse "Cloud Usage", "Session usage"/"Hourly usage", "Weekly usage" blocks; plan name; account email) | API key validation + `/api/tags` model count (no usage %) | — |
| MiniMax | Cookie scrape of MiniMax Token Plan console (CodexBar pattern adapted to MiniMax's HTML) | Subscription Key + Anthropic-compatible probe at `https://api.minimax.io/anthropic`, capture `anthropic-ratelimit-*` headers | — |

**Shared utilities:**
- `html-usage-parser.ts` — same regex structure (label block + `% used` text + `data-time` attr), different label lists per provider. Used by Ollama + MiniMax cookie paths.
- `probe-headers.ts` — same parse shape, different header names. Used by OpenAI + Gemini + Anthropic fallback.
- `anthropic-compatible-usage.ts` — shared OAuth usage API call shape, used by Anthropic primary + MiniMax (if endpoint exists).

**CodexBar reference patterns:**
- Ollama cookie: `https://github.com/steipete/CodexBar/blob/main/Sources/CodexBarCore/Providers/Ollama/OllamaUsageFetcher.swift` and `OllamaUsageParser.swift`
- Anthropic windows: 5-hour rolling + 7-day, both available via OAuth usage API

## Settings UI

Single page (`/settings`), accessible from dashboard's header gear icon. Vertical list of per-provider config cards. Each card:
- Enable/disable toggle
- Display name override (optional)
- Sort order up/down (controls dashboard vertical order)
- Credentials field (provider-specific — see below)
- Thresholds: yellow <25%, red <10% (editable inline)
- `TEST CONNECTION` button → runs `validateCredentials()` + one-off `fetch()`, shows result inline
- Last-fetched timestamp + last error message

**Per-provider credential fields:**

| Provider | Field |
|---|---|
| Anthropic | OAuth token (single text area) |
| OpenAI | API key |
| Google Gemini | API key |
| Ollama Cloud | `Cookie:` header (large text area) |
| MiniMax | Subscription Key + optional cookie header (two fields) |

**SAVE** button at bottom (disabled until form dirty). Global `clear all credentials` button with confirm dialog.

**Network exposure note:** without auth, the settings endpoint is reachable by any LAN device. Acceptable for LAN-only deployment. If the device is ever exposed, put behind reverse proxy with basic auth.

## Error Handling

| Failure | UI treatment | Retry behavior |
|---|---|---|
| 401/403 (bad API key) | `AUTH ERROR` in red, dimmed bar, tooltip explains; inline in settings | No auto-retry until credentials updated |
| Cookie expired (Ollama/MiniMax/Anthropic web) | `COOKIE EXPIRED — RE-PASTE IN SETTINGS` in pulsing red | No auto-retry until cookie updated |
| Network / 5xx | `FETCH FAILED` in muted red; last-known-good value stays visible | Auto-retry next poll |
| 429 (limit hit) | `LIMIT HIT — RESETS IN X` with red bar at 100% | Skip until window resets; resume normal polling |
| HTML parse error (Ollama/MiniMax cookie path) | `PARSE ERROR — LOG TO INVESTIGATE`; raw HTML in `rawResponse` for debugging | Auto-retry; surface in settings if persistent |

**Graceful degradation:** dashboard NEVER goes blank. If 4/5 providers fail, the 5th still renders. If all fail, centered "ALL FETCHES FAILED — LAST SUCCESS: <timestamp>" but layout stays intact.

**Alerts:** subtle in-card pulse on errors. No browser notifications, no emails.

**Logging:** structured stdout log per fetch attempt: `{ provider, outcome, durationMs, errorCode }`. No credentials, no full response bodies (only counts/lengths).

## Testing Strategy

**Framework:** Vitest + `@nuxt/test-utils` (Nuxt 4 convention).

**Unit tests** (no DB, no HTTP):
- `server/providers/base.test.ts` — normalization rules, window-selection
- `server/providers/anthropic.test.ts` — OAuth response mapping, header parsing, fallback chain
- `server/providers/openai.test.ts` — `x-ratelimit-*` parsing
- `server/providers/google.test.ts` — Gemini header parsing
- `server/providers/ollama-cloud.test.ts` — HTML scraping against fixture HTML
- `server/providers/minimax.test.ts` — MiniMax console scrape + Anthropic-compatible probe
- `server/utils/encrypt.test.ts` — credential encryption round-trip
- `server/polling/scheduler.test.ts` — stagger, retry, backoff

**Integration tests** (one DB, mocked upstream):
- `server/db/snapshots.test.ts` — write/read/upsert; history query
- `server/api/dashboard.test.ts` — endpoint returns latest snapshots
- `server/api/settings.test.ts` — credential save/load with encryption

**E2E** (Playwright):
- `tests/e2e/dashboard.spec.ts` — viewport forced to 1280×720; asserts party screen renders with 0 providers (empty state) and 2 mocked providers (layout, threshold colors, drill-in)

**Fixtures:** synthetic, constructed in tests. CodexBar's test fixtures (MIT licensed) may be adapted but never committed as live-recorded responses.

**Manual QA:** per-provider real-credential test before MVP done.

## Tech Stack

- **Framework:** Nuxt 4 (existing)
- **DB:** SQLite + Drizzle ORM (existing)
- **Styling:** Tailwind CSS (existing) + custom CSS variables for palette + pixel-rendering rules
- **Fonts:** `@nuxt/fonts` (add) hosting Press Start 2P
- **Encryption:** Node `crypto` (built-in, AES-256-GCM)
- **HTTP:** native `fetch` (Node 20+)
- **Testing:** Vitest + `@nuxt/test-utils` + Playwright

## Dependencies to Add

- `@nuxt/fonts` — pixel font hosting
- `vitest` — test runner
- `@nuxt/test-utils` — Nuxt integration
- `@playwright/test` — E2E
- `happy-dom` — test DOM environment (or jsdom)
- `dotenv` is already a transitive dep via Nuxt; `.env.example` will include the new `NUXT_ENCRYPTION_KEY` line

No additional runtime dependencies for the providers themselves — all upstreams reachable via native `fetch` and HTML regex parsing.

## Auth Removal

The `nuxt-auth-utils` module is removed along with the login/register pages and `auth`/`guest` middleware. `app/middleware/`, `app/pages/login.vue`, `app/pages/register.vue`, and `app/pages/index.vue` (the landing page) are deleted. The dashboard route `/dashboard` loses its `auth` middleware gate. The existing `users` table is dropped from the schema.

## Open Questions / Risks

- **Ollama / MiniMax HTML scraping fragility** — these providers don't expose a public usage API; we scrape their console pages. If they restructure the HTML, the parser breaks. Mitigations: store raw HTML in `rawResponse` for post-mortem; alert via the in-card `PARSE ERROR` state; user can re-paste cookie after a session change. Documented fragility in user-facing settings.
- **Claude OAuth scope requirement** — `user:profile` scope is non-standard; user may need to use `claude setup-token` or fall back to cookie-paste. Document in settings UI help text.
- **MiniMax API shape uncertainty** — Anthropic-compatible base URL is documented, but specific headers / endpoints for usage data are not. The Anthropic-compatible probe path may produce only `anthropic-ratelimit-*` headers (per-minute) rather than 5h/weekly numbers. If so, MiniMax effectively shows RPM as its primary metric, with the cookie path as the only way to see 5h/weekly. Acceptable but worth surfacing in the spec.
- **Single user / LAN trust** — no auth means anyone on the network sees your API keys. Acceptable for the use case; flagged in the spec.

## Out of Scope (Future)

- Browser push notifications / email alerts
- Multi-user / auth
- Cross-device responsive layout
- Custom sprites (sprite art is placeholder for MVP; user can drop in real 64×64 PNGs later)
- Sound effects / chiptune BGM
- Cost tracking (would need billing API access)
- Provider-specific historical analytics (charts beyond a 7-day sparkline)
- WebSocket push updates (vs polling)
