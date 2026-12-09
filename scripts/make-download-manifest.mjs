import { copyFile, mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

/** Copia os artefatos já gerados para public/downloads e publica o manifesto lido pela página /download. */
const root = process.cwd()
const releaseDir = resolve(root, 'release')
const publicDir = resolve(root, 'public', 'downloads')
await mkdir(publicDir, { recursive: true })

const candidates = [
  { id: 'windows', from: join(releaseDir, 'MRQ-Cifras-Setup-0.1.0.exe'), label: 'MRQ-Cifras-Setup-0.1.0.exe' },
  { id: 'mac', from: join(releaseDir, 'MRQ Cifras.dmg'), label: 'MRQ-Cifras.dmg' },
  { id: 'android', from: resolve(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'), label: 'MRQ-Cifras.apk' },
]

// Cloudflare Pages aceita no máximo 25 MiB por arquivo; instaladores maiores ficam só no dispositivo local.
const MAX_ASSET_BYTES = 25 * 1024 * 1024
const files = {}
for (const candidate of candidates) {
  if (!existsSync(candidate.from)) continue
  const info = await stat(candidate.from)
  if (info.size > MAX_ASSET_BYTES) {
    files[candidate.id] = { url: '', label: candidate.label, size: info.size, local: true }
    continue
  }
  await copyFile(candidate.from, join(publicDir, candidate.label))
  files[candidate.id] = { url: `/downloads/${candidate.label}`, label: candidate.label, size: info.size }
}

// Nomes alternativos do electron-builder (version já embutida ou espaços no nome).
if (!files.windows && existsSync(releaseDir)) {
  for (const name of await readdir(releaseDir)) {
    if (!/^MRQ-Cifras-Setup-.*\.exe$/i.test(name)) continue
    const info = await stat(join(releaseDir, name))
    if (info.size > MAX_ASSET_BYTES) {
      files.windows = { url: '', label: name, size: info.size, local: true }
    } else {
      await copyFile(join(releaseDir, name), join(publicDir, name))
      files.windows = { url: `/downloads/${name}`, label: name, size: info.size }
    }
    break
  }
}

const manifest = { updatedAt: new Date().toISOString().slice(0, 10), files }
await writeFile(join(publicDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`Manifesto gerado com ${Object.keys(files).length} instalador(es): ${Object.keys(files).join(', ') || 'nenhum'}`)
