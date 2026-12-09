// Captura as fotos reais (prints de celular) de cada ferramenta do app para o guia de ajuda.
// Uso: node scripts/capture-help-shots.mjs [baseUrl]
import { chromium } from '@playwright/test'
import { mkdirSync, rmSync, existsSync } from 'node:fs'

const BASE = process.argv[2] || 'http://127.0.0.1:5199'
const OUT = 'public/help'
const WIDTH = 390
const HEIGHT = 780

// Rotas -> nome do arquivo (sem extensão)
const SHOTS = [
  { route: '/home', file: 'home', title: 'Início' },
  { route: '/mysongs', file: 'musicas', title: 'Minhas músicas' },
  { route: '/newsong', file: 'novamusica', title: 'Nova música' },
  { route: '/repertoires', file: 'repertorios', title: 'Repertórios' },
  { route: '/newlist', file: 'novorepertorio', title: 'Novo repertório' },
  { route: '/live', file: 'apresentacao', title: 'Apresentação ao vivo' },
  { route: '/song', file: 'cifra', title: 'Cifra aberta' },
  { route: '/transpose', file: 'transpor', title: 'Transpor' },
  { route: '/harmony', file: 'harmonia', title: 'Harmonia' },
  { route: '/ai-songs', file: 'busca', title: 'Buscador' },
  { route: '/chords', file: 'acordes', title: 'Dicionário de acordes' },
  { route: '/groups', file: 'grupos', title: 'Grupos' },
  { route: '/events', file: 'eventos', title: 'Eventos' },
  { route: '/agenda', file: 'agenda', title: 'Agenda' },
  { route: '/scale', file: 'escala', title: 'Escala de grupos' },
  { route: '/rehearsal', file: 'ensaio', title: 'Ensaio virtual' },
  { route: '/importer', file: 'importar', title: 'Importar' },
  { route: '/transcriber', file: 'transcricao', title: 'Transcrição' },
  { route: '/bible', file: 'biblia', title: 'Bíblia' },
  { route: '/polls', file: 'enquetes', title: 'Enquetes' },
  { route: '/chat', file: 'chat', title: 'Chat' },
  { route: '/gallery', file: 'galeria', title: 'Galeria' },
  { route: '/offline', file: 'offline', title: 'Offline e backup' },
  { route: '/settings', file: 'configuracoes', title: 'Configurações' },
  { route: '/account', file: 'conta', title: 'Minha conta' },
  { route: '/download', file: 'baixar', title: 'Baixar o app' },
]

const SESSION = {
  name: 'Marcelo R. Queiroz', email: 'mrqstudio@gmail.com', role: 'admin',
  remember: true, signedInAt: new Date().toISOString(), provider: 'google',
}

if (existsSync(OUT)) rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
})
// 1ª navegação: sem mrqcifras.v1 => o store faz o seed automático (músicas, repertórios, grupos).
// Navegações seguintes: mantém o banco (já com perfil completo, para o ProfileGate não cobrir as fotos).
await context.addInitScript((session) => {
  window.localStorage.setItem('mrqcifras.auth.session', JSON.stringify(session))
  if (!window.sessionStorage.getItem('mrqcifras.helpseed')) {
    window.localStorage.removeItem('mrqcifras.v1')
    window.sessionStorage.setItem('mrqcifras.helpseed', '1')
  }
}, SESSION)

const page = await context.newPage()

// Descobre o id real de uma música do seed para a rota /song
await page.goto(BASE + '/mysongs', { waitUntil: 'domcontentloaded', timeout: 30000 })
await page.waitForTimeout(1500)
const songId = await page.evaluate(() => {
  try {
    const db = JSON.parse(window.localStorage.getItem('mrqcifras.v1') || '{}')
    return (db.songs && db.songs[0] && db.songs[0].id) || ''
  } catch { return '' }
})
if (!songId) { console.error('ERRO: nenhum id de música encontrado no seed.'); process.exit(1) }
console.log('id da música do seed:', songId)

// Completa o perfil para o ProfileGate (modal "Complete seus dados") não aparecer nas fotos.
const patched = await page.evaluate(() => {
  try {
    const raw = window.localStorage.getItem('mrqcifras.v1')
    if (!raw) return false
    const db = JSON.parse(raw)
    db.user = {
      ...(db.user || {}),
      name: 'Marcelo R. Queiroz',
      email: 'mrqstudio@gmail.com',
      role: 'admin',
      birthDate: '1985-04-12',
      phone: '(11) 98888-7777',
      profileCompletedAt: new Date().toISOString(),
    }
    window.localStorage.setItem('mrqcifras.v1', JSON.stringify(db))
    return true
  } catch { return false }
})
if (!patched) { console.error('ERRO: não foi possível completar o perfil.'); process.exit(1) }
console.log('perfil completo para as capturas')

for (const shot of SHOTS) {
  const route = shot.route === '/song' ? `/song?id=${songId}` : shot.route
  try {
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForTimeout(900)
    // espera o app pintar (evita tela preta em rotas lentas)
    await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 5, null, { timeout: 10000 }).catch(() => {})
    await page.screenshot({
      path: `${OUT}/${shot.file}.jpg`,
      type: 'jpeg',
      quality: 72,
      clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
    })
    console.log('ok  ', shot.file.padEnd(14), route)
  } catch (e) {
    console.error('FAIL', shot.file, route, String(e).slice(0, 140))
  }
}

await browser.close()
console.log('\nFotos salvas em', OUT)
