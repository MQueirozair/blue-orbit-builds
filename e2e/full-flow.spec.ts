import { expect, test } from '@playwright/test'

// As 26 telas do mapa de produto, mapeadas para as rotas minúsculas do app local.
const routes = [
  '/home',              // S01 Home
  '/mysongs',           // S02 Minhas músicas
  '/song',              // S03 Visualizador de cifra
  '/newsong',           // S04 Nova música
  '/repertoires',       // S05 Meus repertórios
  '/repertoire',        // S06 Ver repertório
  '/newlist',           // S07 Novo repertório
  '/groups',            // S08 Meus grupos
  '/scale',             // S09 Escala de voluntários
  '/agenda',            // S10 Agenda do grupo
  '/rehearsal',         // S11 Ensaio virtual
  '/live',              // S12 Setlist ao vivo
  '/offline',           // S13 Acesso offline
  '/account',           // S14 Minha conta
  '/transpose',         // S15 Ferramenta de transposição
  '/harmony',           // S16 Gerador de harmonia
  '/ai-songs',          // S17 Buscador gospel IA
  '/chords',            // S18 Dicionário de acordes
  '/importer',          // S19 Importador
  '/transcriber',       // S20 Studio de transcrição
  '/bible',             // S21 Bíblia Sagrada
  '/devotional',        // S22 Devocional do dia
  '/polls',             // S23 Enquetes
  '/chat',              // S24 Chat
  '/admin',             // S25 Administração
  '/help',              // S26 Ajuda e suporte
]

for (const route of routes) {
  test(`abre ${route}`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(route)
    // /song e /repertoire exigem ?id=; sem ele exibem EmptyState (role=status) em vez de h1.
    await expect(page.locator('h1, [role="status"]').first()).toBeVisible()
    expect(errors).toEqual([])
  })
}
