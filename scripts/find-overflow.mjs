// Diagnóstico pontual: encontra o elemento que causa overflow horizontal.
import { chromium } from '@playwright/test'

const BASE = process.argv[2] || 'http://127.0.0.1:5199'
const ROUTE = process.argv[3] || '/download'
const WIDTH = Number(process.argv[4] || 390)

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: WIDTH, height: 844 }, isMobile: true, hasTouch: true })
await context.addInitScript(() => {
  window.localStorage.setItem('mrqcifras.auth.session', JSON.stringify({
    name: 'Marcelo R. Queiroz', email: 'mrqstudio@gmail.com', role: 'admin', remember: true,
    signedInAt: new Date().toISOString(), provider: 'google',
  }))
})
const page = await context.newPage()
await page.goto(BASE + ROUTE, { waitUntil: 'load', timeout: 60000 })
await page.waitForTimeout(1200)

const result = await page.evaluate(() => {
  const vw = document.documentElement.clientWidth
  const out = []
  const walk = (el, depth) => {
    const r = el.getBoundingClientRect()
    if (r.width > vw + 1) {
      const s = getComputedStyle(el)
      out.push({
        depth,
        tag: el.tagName,
        cls: (el.className?.baseVal ?? el.className ?? '').toString().slice(0, 120),
        w: Math.round(r.width),
        left: Math.round(r.left),
        text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60),
        overflowX: s.overflowX,
        whiteSpace: s.whiteSpace,
        display: s.display,
        minWidth: s.minWidth,
        wordBreak: s.wordBreak,
      })
    }
    for (const c of el.children) walk(c, depth + 1)
  }
  walk(document.body, 0)
  return { vw, scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, out }
})

console.log('vw=', result.vw, 'scrollW=', result.scrollWidth, 'innerW=', result.innerWidth)
for (const o of result.out) {
  console.log(`${'  '.repeat(Math.min(o.depth, 14))}[${o.tag}] w=${o.w} left=${o.left} ovx=${o.overflowX} ws=${o.whiteSpace} disp=${o.display} minW=${o.minWidth} :: ${o.cls} :: ${o.text}`)
}
await browser.close()
