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
