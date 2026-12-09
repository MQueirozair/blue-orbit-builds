import { chromium } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'android/app/src/main/res')

const innerSvg = (width, height) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" style="width:${width}px;height:${height}px">
  <circle cx="24" cy="43" r="8" fill="none" stroke="#00FF7F" stroke-width="4"/>
  <path d="M32 43V14l18-4" fill="none" stroke="#00FF7F" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12 22h8M12 30h6" fill="none" stroke="#00FF7F" stroke-width="3" stroke-linecap="round" opacity=".7"/>
</svg>`

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()

const densities = {
  mdpi: 48,
  hdpi: 72,
  xhdpi: 96,
  xxhdpi: 144,
  xxxhdpi: 192,
}

async function render(size, round) {
  await page.setViewportSize({ width: size, height: size })
  const content = round
    ? `<div style="width:${size}px;height:${size}px;border-radius:50%;overflow:hidden">${innerSvg(size, size)}</div>`
    : innerSvg(size, size)
  await page.setContent(`<style>html,body{margin:0;padding:0;overflow:hidden}svg,div{display:block}</style>${content}`)
  const buf = (await page.screenshot({ type: 'png' }))
  return buf
}

for (const folder of Object.keys(densities)) {
  const base = densities[folder]
  const res = join(outDir, `mipmap-${folder}`)
  await mkdir(res, { recursive: true })
  const fg = await render(base, false)
  const round = await render(base * 1.5, true)
  const fs = await import('node:fs/promises')
  await writeFile(join(res, 'ic_launcher_foreground.png'), fg)
  await writeFile(join(res, 'ic_launcher.png'), fg)
  await writeFile(join(res, 'ic_launcher_round.png'), round)
}

await browser.close()
console.log('android launcher icons regenerated (green #00FF7F on #0A0E14)')
