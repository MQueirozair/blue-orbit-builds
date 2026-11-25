import { expect, test } from '@playwright/test'

for (const route of ['/polls', '/chat', '/admin', '/help']) {
  test(`abre ${route}`, async ({ page }) => {
    await page.goto(route)
    await expect(page.locator('h1')).toBeVisible()
  })
}

test('voto da enquete persiste no banco local', async ({ page }) => {
  await page.goto('/polls')
  await page.getByRole('button', { name: /Sexta, 19h/ }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: /Sexta, 19h.*100%/ })).toBeDisabled()
})

test('mensagem do chat persiste no banco local', async ({ page }) => {
  await page.goto('/chat')
  await page.getByLabel('Mensagem').fill('Mensagem de teste local')
  await page.getByRole('button', { name: 'Enviar' }).click()
  await page.reload()
  await expect(page.getByText('Mensagem de teste local')).toBeVisible()
})

test('admin mostra contadores do banco local', async ({ page }) => {
  await page.goto('/admin')
  await expect(page.getByText('Músicas', { exact: true })).toBeVisible()
  await expect(page.getByText('Repertórios', { exact: true })).toBeVisible()
  await expect(page.getByText('Grupos', { exact: true })).toBeVisible()
})

test('ajuda filtra perguntas pela busca rápida', async ({ page }) => {
  await page.goto('/help')
  await page.getByLabel('Busca rápida').fill('transponho')
  await expect(page.getByText(/Como transponho uma cifra/)).toBeVisible()
  await expect(page.getByText(/Como adiciono uma música/)).toHaveCount(0)
})
