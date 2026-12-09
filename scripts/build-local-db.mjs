import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { buildLocalDb } from './local-db-mapper.mjs'

const source = resolve(process.argv[2] ?? 'C:/Users/EST/Documents/mrq-cifras-backup-2026-11-05.json')
const output = resolve(process.argv[3] ?? 'imports/mrq-cifras-local-db.json')

const snapshot = JSON.parse(await readFile(source, 'utf8'))
const db = buildLocalDb(snapshot)
const json = JSON.stringify(db, null, 2)
const bytes = new TextEncoder().encode(json).length
if (bytes > 5 * 1024 * 1024) {
  throw new Error(`DB gerado tem ${(bytes / 1024 / 1024).toFixed(1)} MB e excede o limite de 5 MB`)
}
await mkdir(dirname(output), { recursive: true })
await writeFile(output, json)
console.log(`${db.songs.length} músicas exportadas para ${output} (${(bytes / 1024 / 1024).toFixed(2)} MB)`)
