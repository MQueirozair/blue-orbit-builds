import { expect, test } from '@playwright/test'

test('mostra status offline e botão de sincronizar', async ({ page }) => {
  await page.goto('/offline')
  await expect(page.getByRole('button', { name: /Sincronizar agora/ }).first()).toBeVisible()
  await expect(page.getByText(/Offline/).first()).toBeVisible()
})

test('mostra o badge de sincronização no cabeçalho', async ({ page }) => {
  await page.goto('/home')
  await expect(page.getByRole('button', { name: /Sincronizar agora/ }).first()).toBeVisible()
})

test('atualiza o status quando a conexão volta', async ({ page }) => {
  await page.goto('/offline')
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.getByText(/Sincronizado|Erro/).first()).toBeVisible({ timeout: 10_000 })
})
