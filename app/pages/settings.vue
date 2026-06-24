<script setup lang="ts">
import type { ProviderKey } from '~~/server/providers/base'
import { ALL_PROVIDERS } from '~~/server/providers/registry'

definePageMeta({ middleware: [] })

const { drafts, load, save, testConnection, lastTestResult, hasChanges, markDirty } = useSettings()
onMounted(load)

const dirty = computed(() => hasChanges.value)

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
  const current = drafts.value[key]
  if (!current) return
  drafts.value[key] = { ...current, ...patch }
  markDirty()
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
