import { expect, test } from '@playwright/test'

const routes = [
  '/account',
  '/transpose',
  '/harmony',
  '/ai-songs',
  '/chords',
  '/importer',
  '/transcriber',
  '/bible',
  '/devotional',
]

for (const route of routes) {
  test(`abre ${route}`, async ({ page }) => {
    await page.goto(route)
    await expect(page.locator('h1')).toBeVisible()
  })
}

test('/harmony sem credencial mostra aviso', async ({ page }) => {
  await page.goto('/harmony')
  await expect(page.getByText(/credencial|não configurado/i).first()).toBeVisible()
})

for (const route of ['/ai-songs', '/importer', '/transcriber']) {
  test(`${route} não chama serviço externo sem configuração`, async ({ page }) => {
    await page.goto(route)
    await expect(page.getByText(/credencial|não configurado/i).first()).toBeVisible()
  })
}

test('Bíblia sem conteúdo do usuário mostra aviso', async ({ page }) => {
  await page.goto('/bible')
  await expect(page.getByText(/data\/content|conteúdo não fornecido/i).first()).toBeVisible()
})

test('Devocional sem conteúdo do usuário mostra aviso', async ({ page }) => {
  await page.goto('/devotional')
  await expect(page.getByText(/data\/content|conteúdo não fornecido/i).first()).toBeVisible()
})

test('perfil persistido localmente', async ({ page }) => {
  await page.goto('/account')
  await page.getByLabel('Nome').fill('Músico Local')
  await page.getByRole('button', { name: 'Salvar perfil' }).click()
  await page.reload()
  await expect(page.getByLabel('Nome')).toHaveValue('Músico Local')
})

test('transposição usa a grade local', async ({ page }) => {
  await page.goto('/transpose')
  await page.getByRole('textbox', { name: 'Cifra' }).fill('C G Am F')
  await page.getByRole('button', { name: '+', exact: true }).click()
  await expect(page.getByText('C#G#A#mF#', { exact: true })).toBeVisible()
})
