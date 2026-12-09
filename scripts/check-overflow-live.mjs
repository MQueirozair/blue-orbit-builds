// Checagem rápida de overflow horizontal no site publicado (sem screenshots).
// Uso: node scripts/check-overflow-live.mjs [baseUrl] [largura] [altura]
import { chromium } from '@playwright/test'

const BASE = process.argv[2] || 'https://mrq-cifras.pages.dev'
const WIDTH = Number(process.argv[3] || 390)
const HEIGHT = Number(process.argv[4] || 844)

const ROUTES = [
  '/home', '/mysongs', '/repertoires', '/groups', '/events', '/account', '/settings',
  '/chords', '/transpose', '/harmony', '/ai-songs', '/importer', '/transcriber',
  '/bible', '/devotional', '/polls', '/chat', '/admin', '/help', '/download',
  '/live', '/song', '/gallery', '/mashup', '/scale', '/agenda', '/rehearsal', '/offline',
  '/newsong', '/newlist', '/shared', '/design',
]

const SESSION = {
  name: 'Marcelo R. Queiroz', email: 'mrqstudio@gmail.com', role: 'admin',
  remember: true, signedInAt: new Date().toISOString(), provider: 'google',
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
})
await context.addInitScript((session) => {
  window.localStorage.setItem('mrqcifras.auth.session', JSON.stringify(session))
}, SESSION)

const page = await context.newPage()
const failures = []

for (const route of ROUTES) {
  try {
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForTimeout(600)
    const m = await page.evaluate(() => ({
      vw: document.documentElement.clientWidth,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }))
    const bad = m.scrollW > m.vw + 1
    if (bad) failures.push({ route, ...m })
    console.log(`${bad ? 'FAIL' : 'ok  '} ${route.padEnd(15)} vw=${m.vw} scrollW=${m.scrollW} innerW=${m.innerW}`)
  } catch (e) {
    const message = String(e).slice(0, 120)
    failures.push({ route, error: message })
    console.log(`ERR  ${route.padEnd(15)} ${message}`)
  }
}

await browser.close()
console.log('\n=== FALHAS ===')
console.log(JSON.stringify(failures, null, 2))
process.exitCode = failures.length ? 1 : 0
