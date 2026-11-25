import { chromium } from 'playwright'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'build', 'icons')
await mkdir(out, { recursive: true })

const svg = await readFile(join(root, 'public', 'favicon.svg'), 'utf8')
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
const pngs = new Map()

for (const size of [16, 32, 48, 64, 128, 256, 512, 1024]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`)
  pngs.set(size, await page.screenshot({ type: 'png' }))
}
await browser.close()

const u16 = n => Buffer.from([n & 255, n >> 8])
const u32 = n => Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255])
const u32be = n => Buffer.from([(n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255])

// ICO: PNG-compressed entries, Windows accepts these.
const icoSizes = [16, 32, 48, 64, 128, 256]
const icoEntries = icoSizes.map(size => ({ size, data: pngs.get(size) }))
const icoHeader = Buffer.concat([u16(0), u16(1), u16(icoEntries.length)])
let offset = 6 + 16 * icoEntries.length
const dir = Buffer.concat(icoEntries.map(e => {
  const entry = Buffer.concat([
    Buffer.from([e.size === 256 ? 0 : e.size, e.size === 256 ? 0 : e.size, 0, 0]),
    u16(1), u16(32), u32(e.data.length), u32(offset),
  ])
  offset += e.data.length
  return entry
}))
await writeFile(join(out, 'icon.ico'), Buffer.concat([icoHeader, dir, ...icoEntries.map(e => e.data)]))

// ICNS: PNG entries at the standard macOS icon sizes.
const icnsTypes = [[128, 'ic07'], [256, 'ic08'], [512, 'ic09'], [1024, 'ic10']]
const chunks = icnsTypes.map(([size, type]) => {
  const data = pngs.get(size)
  const len = 8 + data.length
  const header = Buffer.concat([Buffer.from(type, 'ascii'), u32be(len)])
  return Buffer.concat([header, data])
})
const icnsLen = 8 + chunks.reduce((sum, c) => sum + c.length, 0)
await writeFile(join(out, 'icon.icns'), Buffer.concat([Buffer.from('icns', 'ascii'), u32be(icnsLen), ...chunks]))

console.log(`icons: ${icoEntries.length} ICO entries, ${chunks.length} ICNS entries`)
