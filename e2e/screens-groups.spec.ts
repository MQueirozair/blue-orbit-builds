import { expect, test } from '@playwright/test'

test('abre /groups e cria um grupo', async ({ page }) => {
  await page.goto('/groups')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByLabel('Nome do grupo').fill('Banda Teste')
  await page.getByRole('button', { name: 'Novo grupo' }).click()
  await expect(page.getByText('Banda Teste')).toBeVisible()
})

test('abre /scale e adiciona voluntário', async ({ page }) => {
  await page.goto('/scale')
  await expect(page.getByRole('heading', { name: 'Escala de voluntários', level: 1 })).toBeVisible()
  await page.getByLabel('Voluntário').fill('Ana')
  await page.getByRole('button', { name: 'Adicionar à escala' }).click()
  await expect(page.getByText('Ana')).toBeVisible()
})

test('abre /agenda e cria compromisso', async ({ page }) => {
  await page.goto('/agenda')
  await expect(page.getByRole('heading', { name: 'Agenda do grupo', level: 1 })).toBeVisible()
  await page.getByLabel('Compromisso').fill('Culto de domingo')
  await page.getByRole('button', { name: 'Novo compromisso' }).click()
  await expect(page.getByText('Culto de domingo')).toBeVisible()
})

test('abre /rehearsal e cria ensaio virtual', async ({ page }) => {
  await page.goto('/rehearsal')
  await expect(page.getByRole('heading', { name: 'Ensaio virtual', level: 1 })).toBeVisible()
  await page.getByLabel('Título do ensaio').fill('Ensaio geral')
  await page.getByRole('button', { name: 'Novo ensaio' }).click()
  await expect(page.getByText('Ensaio geral')).toBeVisible()
})

test('abre /live com pedal e setlist', async ({ page }) => {
  await page.goto('/live')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /Próxima/ }).first()).toBeVisible()
  await expect(page.getByText(/Use ← → ou Espaço/)).toBeVisible()
})
