// Mede a largura min-content de cada descendente para achar o que não encolhe.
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
  const measure = (el) => {
    const holder = document.createElement('div')
    holder.setAttribute('style', 'position:absolute!important;left:-99999px!important;top:0!important;width:min-content!important;max-width:none!important;')
    const clone = el.cloneNode(true)
    clone.setAttribute('style', 'width:min-content!important;max-width:none!important;')
    holder.appendChild(clone)
    document.body.appendChild(holder)
    const w = Math.round(clone.getBoundingClientRect().width)
    holder.remove()
    return w
  }
  const all = document.querySelectorAll('main *')
  for (const el of all) {
    const r = el.getBoundingClientRect()
    if (r.width <= vw + 1) continue
    const mc = measure(el)
    if (mc > vw + 1) {
      out.push({
        tag: el.tagName,
        cls: (el.className?.baseVal ?? el.className ?? '').toString().slice(0, 100),
        w: Math.round(r.width), minContent: mc,
        text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50),
      })
    }
  }
  return { vw, out }
})

console.log('vw=', result.vw)
for (const o of result.out) console.log(`[${o.tag}] w=${o.w} minContent=${o.minContent} :: ${o.cls} :: ${o.text}`)
await browser.close()
