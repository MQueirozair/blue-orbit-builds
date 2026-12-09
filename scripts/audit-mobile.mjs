// Auditoria de layout mobile: detecta overflow horizontal e elementos fora da tela.
// Uso: node scripts/audit-mobile.mjs [baseUrl] [largura]
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const BASE = process.argv[2] || 'http://127.0.0.1:5199'
const WIDTH = Number(process.argv[3] || 390)
const HEIGHT = Number(process.argv[4] || 844)
const OUT = 'artifacts/mobile-audit'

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

mkdirSync(OUT, { recursive: true })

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
  window.localStorage.setItem('mrqcifras.v1', JSON.stringify({
    version: 1,
    user: { name: session.name, email: session.email, role: session.role },
    songs: [], repertoires: [], groups: [], events: [],
  }))
}, SESSION)

const page = await context.newPage()
const problems = []

for (const route of ROUTES) {
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
  try {
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 20000 })
    await page.waitForTimeout(700)
  } catch (e) {
    problems.push({ route, issue: 'navigation-failed', detail: String(e).slice(0, 160) })
    continue
  }
  const info = await page.evaluate(() => {
    const de = document.documentElement
    const vw = de.clientWidth
    const offenders = []
    const seen = new Set()
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const style = getComputedStyle(el)
      if (style.position === 'fixed') continue
      const right = r.right
      const left = r.left
      if (right <= vw + 1 && left >= -1) continue
      // ignora filhos de containers com overflow próprio (carrossel/tabela)
      let p = el.parentElement
      let clipped = false
      while (p) {
        const ps = getComputedStyle(p)
        if (ps.overflowX === 'auto' || ps.overflowX === 'scroll' || ps.overflowX === 'hidden') { clipped = true; break }
        p = p.parentElement
      }
      if (clipped) continue
      const key = el.tagName + '.' + (el.className?.baseVal ?? el.className ?? '').toString().slice(0, 80)
      if (seen.has(key)) continue
      seen.add(key)
      offenders.push({
        tag: el.tagName,
        cls: (el.className?.baseVal ?? el.className ?? '').toString().slice(0, 110),
        left: Math.round(left), right: Math.round(right), width: Math.round(r.width),
        text: (el.textContent || '').trim().slice(0, 45),
      })
      if (offenders.length >= 6) break
    }
    return {
      vw,
      scrollWidth: de.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      innerWidth: window.innerWidth,
      offenders,
    }
  })
  const overflow = info.scrollWidth - info.vw
  if (overflow > 1 || info.offenders.length) {
    problems.push({ route, issue: 'overflow', overflow, innerWidth: info.innerWidth, vw: info.vw, offenders: info.offenders })
  }
  if (errors.length) problems.push({ route, issue: 'js-error', detail: errors.join(' | ') })
  const name = route.replace(/\//g, '_') || '_root'
  await page.screenshot({ path: `${OUT}/${WIDTH}${name}.png`, fullPage: false })
  console.log(`${overflow > 1 ? 'OVERFLOW' : 'ok      '} ${route} vw=${info.vw} scrollW=${info.scrollWidth} innerW=${info.innerWidth} offenders=${info.offenders.length}`)
}

await browser.close()
console.log('\n=== RESUMO ===')
console.log(JSON.stringify(problems, null, 2))
