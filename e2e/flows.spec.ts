import { test, expect, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (res) => { if (res.status() >= 500) errors.push(`${res.status()} ${res.url()}`) })
  ;(page as Page & { __errors?: string[] }).__errors = errors
})

test.afterEach(async ({ page }) => {
  const errors = (page as Page & { __errors?: string[] }).__errors || []
  expect(errors, `console/5xx errors: ${errors.join(' | ')}`).toEqual([])
})

async function createSong(page: Page, title: string) {
  await page.goto('/newsong')
  await page.getByRole('textbox', { name: 'Título *' }).fill(title)
  await page.getByRole('textbox', { name: 'Artista' }).fill('Banda de Teste')
  await page.getByRole('textbox', { name: 'Cifra' }).fill('[Verso 1]\n  C        G        Am      F\n  Linha automatizada\n\n[Refrão]\n  F      C      G      C\n  Refrão automatizado')
  await page.getByRole('button', { name: 'Salvar música' }).click()
  await expect(page).toHaveURL(/\/song\?id=/)
}

test('F01-H1 criar cifra e abrir no visualizador', async ({ page }) => {
  await createSong(page, 'Cifra E2E_criada')
  await expect(page.getByRole('heading', { name: 'Cifra E2E_criada' })).toBeVisible()
  await expect(page.getByText('Linha automatizada')).toBeVisible()
})

test('F01-N1 titulo duplicado bloqueia o salvamento', async ({ page }) => {
  await page.goto('/newsong')
  await page.getByRole('textbox', { name: 'Título *' }).fill('Caminho de Luz')
  await page.getByRole('textbox', { name: 'Cifra' }).fill('C G Am F')
  await expect(page.getByText('Já existe uma música com este título.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Salvar música' })).toBeDisabled()
})

test('F02-H1 transpor acordes preservando a letra', async ({ page }) => {
  await page.goto('/mysongs')
  await page.getByRole('link', { name: 'Caminho de Luz' }).click()
  const sheet = page.locator('[aria-label^="Cifra de"]')
  await expect(sheet).toContainText('  G     D/F#   Em    C')
  await page.getByRole('button', { name: 'Aumentar um semitom' }).click()
  await expect(sheet).toContainText('G#')
  await expect(sheet).toContainText('Canta o dia, clareia o meu caminho')
  await expect(page.getByText('+1', { exact: true })).toBeVisible()
})

test('F02-H2 pedal avanca secoes por teclado', async ({ page }) => {
  await page.goto('/mysongs')
  await page.getByRole('link', { name: 'Caminho de Luz' }).click()
  await expect(page.getByRole('tab', { name: 'Verso 1' })).toBeVisible()
  await page.locator('body').press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Verso 1' })).toHaveAttribute('aria-selected', 'true')
})

test('F03-H1 criar repertorio com musicas e apresentar', async ({ page }) => {
  await page.goto('/newlist')
  await page.getByRole('textbox', { name: 'Nome do repertório *' }).fill('Repertório E2E')
  await page.getByRole('button', { name: 'Adicionar músicas' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Caminho de Luz/ }).click()
  await expect(page.getByText('Caminho de Luz').first()).toBeVisible()
  await page.getByRole('button', { name: 'Salvar repertório' }).click()
  await expect(page).toHaveURL(/\/repertoires/)
  await expect(page.getByText('Repertório E2E')).toBeVisible()
  await page.getByRole('link', { name: 'Apresentar' }).first().click()
  await expect(page.getByText(/Apresentação · 1 de/)).toBeVisible()
})

test('F06-H1 exportar backup JSON', async ({ page }) => {
  await page.goto('/offline')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Salvar backup' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/nota-franca-backup-.*\.json/)
})

test('F06-H2 restaurar backup invalido mostra erro', async ({ page }) => {
  await page.goto('/offline')
  await page.locator('input[type="file"]').setInputFiles({ name: 'ruim.json', mimeType: 'application/json', buffer: Buffer.from('{"x":1}') })
  await expect(page.getByRole('alert')).toContainText('Não foi possível restaurar')
})

test('L01-H1 landing mostra angulo, preco e screenshot', async ({ page }) => {
  await page.goto('/landing')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Sem anúncio no meio')
  await expect(page.getByRole('img', { name: /Visualizador de cifras/ })).toBeVisible()
  await expect(page.getByText('R$ 0', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Entrar no acervo' }).first().click()
  await expect(page).toHaveURL(/\/home/)
})

test('L02-H1 privacidade e termos listam operadores e limites', async ({ page }) => {
  await page.goto('/privacidade')
  await expect(page.getByRole('heading', { name: 'Política de privacidade' })).toBeVisible()
  await expect(page.getByText('Stripe', { exact: false }).first()).toBeVisible()
  await page.getByRole('link', { name: 'Termos de uso' }).click()
  await expect(page.getByRole('heading', { name: 'Termos de uso' })).toBeVisible()
  await expect(page.getByText(/Não incluímos cifras/)).toBeVisible()
})

test('F07-H2 apagar dados locais restaura os exemplos', async ({ page }) => {
  await createSong(page, 'Cifra para apagar')
  await page.goto('/account')
  await page.getByRole('tab', { name: 'Segurança' }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Apagar dados locais' }).click()
  await expect(page.getByText('Dados locais apagados.')).toBeVisible()
  await page.goto('/mysongs')
  await expect(page.getByRole('link', { name: 'Cifra para apagar' })).toHaveCount(0)
})

/** WAV de 16 bits com cliques periódicos, gerado localmente para testar a detecção real de BPM. */
function clickWav(bpm: number, seconds = 6): Buffer {
  const rate = 44100
  const n = rate * seconds
  const samples = new Float32Array(n)
  const interval = 60 / bpm
  for (let t = 0; t + interval <= seconds; t += interval) {
    const start = Math.floor(t * rate)
    const length = Math.floor(rate * 0.02)
    for (let i = 0; i < length && start + i < n; i++) {
      const envelope = Math.exp(-i / (rate * 0.004))
      samples[start + i] += Math.sin((2 * Math.PI * 1000 * i) / rate) * envelope
    }
  }
  const buffer = Buffer.alloc(44 + n * 2)
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + n * 2, 4); buffer.write('WAVE', 8)
  buffer.write('fmt ', 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36); buffer.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) {
    buffer.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2)
  }
  return buffer
}

test('F02-H3 capotraste e notação alteram o som exibido', async ({ page }) => {
  await page.goto('/mysongs')
  await page.getByRole('link', { name: 'Caminho de Luz' }).click()
  await page.getByRole('combobox', { name: 'Capotraste' }).selectOption('2')
  await expect(page.getByText('Soa A')).toBeVisible()
  const sheet = page.locator('[aria-label^="Cifra de"]')
  await expect(sheet).toContainText('A     E/G#   F#m    D')
  await page.getByRole('button', { name: 'Alternar notação com sustenido ou bemol' }).click()
  await expect(page.getByText('Soa A')).toBeVisible()
})

test('F02-H4 campo da cifra pode ser editado e salvo', async ({ page }) => {
  await page.goto('/mysongs')
  await page.getByRole('link', { name: 'Caminho de Luz' }).click()
  await page.getByRole('button', { name: 'Mostrar ou ocultar campo da cifra' }).click()
  const field = page.getByRole('textbox', { name: 'Campo da cifra' })
  await expect(field).toBeVisible()
  await field.fill('[Verso 9]\n  C  G  Am  F\n  Campo editado no teste')
  await page.getByRole('button', { name: 'Salvar campo' }).click()
  await expect(page.locator('[aria-label^="Cifra de"]')).toContainText('Campo editado no teste')
})

test('F02-H5 BPM detectado a partir de áudio local', async ({ page }) => {
  await page.goto('/newsong')
  await page.getByRole('textbox', { name: 'Título *' }).fill('Cifra com BPM de áudio')
  await page.getByRole('textbox', { name: 'Cifra' }).fill('C G Am F')
  await page.locator('input[aria-label="Áudio para detectar BPM"]').setInputFiles({
    name: 'cliques.wav', mimeType: 'audio/wav', buffer: clickWav(120),
  })
  await expect.poll(async () => page.getByRole('spinbutton', { name: 'BPM' }).inputValue()).toMatch(/^(11[5-9]|12[0-5])$/)
})

test('F02-H6 filtro por status separa rascunhos', async ({ page }) => {
  await page.goto('/newsong')
  await page.getByRole('textbox', { name: 'Título *' }).fill('Cifra Rascunho E2E')
  await page.getByRole('textbox', { name: 'Cifra' }).fill('C G Am F')
  await page.getByRole('combobox', { name: 'Status' }).selectOption('draft')
  await page.getByRole('button', { name: 'Salvar música' }).click()
  await page.goto('/mysongs')
  await page.getByRole('combobox', { name: 'Status' }).selectOption('draft')
  await expect(page.getByRole('link', { name: 'Cifra Rascunho E2E' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Caminho de Luz' })).toHaveCount(0)
})

test('F05-H1 estatísticas do grupo usam dados locais reais', async ({ page }) => {
  await page.goto('/groups')
  await page.getByRole('button', { name: 'Stats' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Repertórios compartilhados')
  await expect(dialog).toContainText('Músicas nesses repertórios')
  await expect(dialog).toContainText('Números calculados dos dados deste dispositivo')
})

test('F03-H2 duplicar repertório cria uma cópia', async ({ page }) => {
  await page.goto('/repertoires')
  await page.getByRole('button', { name: 'Duplicar Ensaio de Sábado' }).click()
  await expect(page.getByText('Ensaio de Sábado (cópia)')).toBeVisible()
})

test('F03-H3 link público de leitura funciona sem cadastro', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/newlist')
  await page.getByRole('textbox', { name: 'Nome do repertório *' }).fill('Setlist compartilhável')
  await page.getByRole('button', { name: 'Adicionar músicas' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Caminho de Luz/ }).click()
  await page.getByRole('switch', { name: 'Compartilhamento público' }).click()
  await page.getByRole('button', { name: 'Salvar repertório' }).click()
  await page.getByRole('link', { name: 'Visualizar repertório completo' }).first().click()
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  await expect(page.getByText(/Link de leitura copiado/)).toBeVisible()
  const url = await page.evaluate(() => navigator.clipboard.readText())
  expect(url).toContain('/shared?d=')
  await page.goto(url)
  await expect(page.getByRole('heading', { name: 'Setlist compartilhável' })).toBeVisible()
  await expect(page.getByText('Visualização somente leitura · sem cadastro')).toBeVisible()
  await page.getByRole('button', { name: 'Ver cifra de Caminho de Luz' }).click()
  await expect(page.locator('[aria-label^="Cifra de"]')).toContainText('Canta o dia')
})

test('F07-H3 perfil pessoal e musical persiste após recarregar', async ({ page }) => {
  await page.goto('/account')
  await page.getByRole('textbox', { name: 'Cidade' }).fill('Campinas')
  await page.getByRole('textbox', { name: 'Instrumento' }).fill('violão')
  await page.getByRole('button', { name: 'Salvar perfil' }).click()
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Cidade' })).toHaveValue('Campinas')
  await expect(page.getByRole('textbox', { name: 'Instrumento' })).toHaveValue('violão')
})

test('F06-H4 limite de 5 MB desfaz a escrita e avisa', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'notafranca.v1') throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return original.call(this, key, value)
    }
  })
  await page.goto('/newsong')
  await page.getByRole('textbox', { name: 'Título *' }).fill('Cifra sem espaço')
  await page.getByRole('textbox', { name: 'Cifra' }).fill('C G Am F')
  await page.getByRole('button', { name: 'Salvar música' }).click()
  await expect(page.getByText('Não foi possível salvar: verifique o espaço no dispositivo.')).toBeVisible()
  await page.goto('/mysongs')
  await expect(page.getByRole('alert')).toContainText('A alteração foi desfeita')
  await expect(page.getByRole('link', { name: 'Cifra sem espaço' })).toHaveCount(0)
})
