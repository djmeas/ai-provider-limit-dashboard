# AI Provider Rate-Limit Dashboard

A single-process Nuxt 4 dashboard that polls five AI providers (Anthropic, OpenAI, Google Gemini, Ollama Cloud, MiniMax) for usage data, encrypts the credentials at rest with `aes-256-gcm`, and renders a pixel-art UI for monitoring.

## Project Structure

```
├── app/
│   ├── app.vue              # App entry (fixed 1280×720 viewport)
│   ├── components/          # Auto-imported Vue components
│   │   ├── EmptyState.vue
│   │   ├── HistorySparkline.vue
│   │   ├── ProviderCard.vue
│   │   ├── SpritePortrait.vue
│   │   └── UsageBar.vue
│   ├── composables/         # Auto-imported composables
│   │   ├── useDashboard.ts  # Shared snapshot map + refresh()
│   │   └── useSettings.ts   # Provider settings drafts + dirty flag
│   └── pages/
│       ├── index.vue        # Redirects to /dashboard
│       ├── dashboard.vue    # Card grid + child route outlet
│       ├── dashboard/[provider].vue  # Drill-in (Teleport to body)
│       └── settings.vue     # Per-provider config cards
├── server/
│   ├── api/
│   │   ├── dashboard.get.ts
│   │   ├── dashboard/[provider]/history.get.ts
│   │   ├── providers/[provider]/refresh.post.ts
│   │   ├── settings.get.ts
│   │   └── settings.put.ts
│   ├── db/                  # Drizzle schema + migrations
│   ├── polling/             # runOnePollCycle + startScheduler
│   ├── providers/           # 5 provider fetchers + shared utilities
│   │   ├── anthropic.ts            (OAuth + cookie + probe tiers)
│   │   ├── anthropic-oauth-usage.ts
│   │   ├── base.ts                 (types, selectHeadline, cache)
│   │   ├── google.ts               (probe)
│   │   ├── html-usage-parser.ts    (Ollama / MiniMax / Claude)
│   │   ├── minimax.ts              (cookie + probe)
│   │   ├── ollama-cloud.ts         (cookie + API key)
│   │   ├── openai.ts               (probe)
│   │   ├── probe-headers.ts        (OpenAI/Gemini/Anthropic header parser)
│   │   └── registry.ts
│   ├── utils/               # db.ts, encrypt.ts
│   └── server/plugins/polling.ts   # Nitro plugin that starts the scheduler
├── tests/
│   ├── e2e/                 # Playwright
│   ├── integration/         # Drizzle + in-memory SQLite
│   └── unit/                # Vitest
├── public/                  # Static assets (sprites, etc.)
├── nuxt.config.ts
├── drizzle.config.ts
├── playwright.config.ts
├── vitest.config.ts
├── package.json
└── AGENTS.md
```

## Tech Stack

- **Framework**: Nuxt 4 (Vue 3 Composition API, TypeScript)
- **Database**: SQLite + Drizzle ORM (WAL mode)
- **Styling**: Tailwind CSS + scoped pixel-art components
- **Auth**: none — the dashboard is single-tenant
- **Encryption**: `aes-256-gcm` via Node `crypto` (passphrase from `NUXT_ENCRYPTION_KEY`)

## Quick Start

1. `npm install`
2. Copy `.env.example` to `.env` and set `NUXT_ENCRYPTION_KEY` (32+ chars)
3. `npm run db:migrate` (first run only)
4. `npm run dev`

## Build & Run Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run db:generate` | Generate Drizzle migrations from schema |
| `npm run db:migrate` | Apply migrations to SQLite database |
| `npm run typecheck` | Run `nuxt typecheck` |
| `npm test` | Run Vitest unit + integration tests |
| `npm run test:e2e` | Run Playwright E2E suite |

## Schema

- `provider_settings` — per-provider config (encrypted credentials, thresholds, poll interval, sort order)
- `usage_snapshots` — time-series of fetched usage data for sparkline history

There is **no** `users` table — the original starter's auth layer was removed in the first task.

## Provider credential model

Each fetcher accepts either `api-key` or `cookie` credentials:
- `Anthropic` — OAuth token (tier 1), cookie scrape (tier 2), or standard API key probe (tier 3)
- `OpenAI` — API key, headers from `/v1/models`
- `Google Gemini` — API key, headers from `generateContent`
- `Ollama Cloud` — cookie from `/settings` (primary) or API key via `/api/tags` (fallback)
- `MiniMax` — cookie from payment/token-plan page (primary) or subscription-key probe (fallback)

## Coding Conventions

- **Vue**: Composition API with `<script setup lang="ts">`
- **Components**: PascalCase filenames; auto-imported from `app/components/`
- **Composables**: `useFoo` in `app/composables/`; auto-imported
- **Server**: `server/api/` for routes, `server/utils/` for utilities
- **State**: Nuxt `useState` (shared across components)
- **No comments** unless explicitly asked
