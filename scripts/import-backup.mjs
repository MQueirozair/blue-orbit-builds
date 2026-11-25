import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const source = resolve(process.env.MRQ_BACKUP_PATH || 'J:\\mrq-cifras-backup-2026-02-19.json')
const outDir = resolve('data')
const raw = readFileSync(source, 'utf8')
let parsed
try {
  parsed = JSON.parse(raw.replace(/^\uFEFF/, ''))
} catch (error) {
  throw new Error(`backup inválido: ${error.message}`)
}

const sourceTables = parsed && typeof parsed === 'object'
  ? (parsed.tables && typeof parsed.tables === 'object' ? parsed.tables : parsed)
  : {}
const aliases = {
  users: 'user',
  songs: 'songs',
  repertoires: 'repertoires',
  groups: 'groups',
  personal_notes: 'notes',
  comments: 'comments',
}
const core = ['songs', 'repertoires', 'groups', 'notes', 'comments', 'user']
const tables = {}
const extra = {}
for (const [name, value] of Object.entries(sourceTables)) {
  if (!Array.isArray(value)) continue
  const target = aliases[name] || name
  if (core.includes(target)) {
    tables[target] = target === 'user' ? value.slice(0, 1) : value
  } else {
    extra[name] = value
  }
}
for (const name of core) if (!(name in tables)) tables[name] = name === 'user' ? [] : []

mkdirSync(outDir, { recursive: true })
writeFileSync(resolve(outDir, 'backup-raw.local.json'), raw)
writeFileSync(resolve(dirname(resolve(outDir, 'master.local.json')), 'master.local.json'), JSON.stringify({
  schemaVersion: 1,
  updatedAt: new Date().toISOString(),
  tables,
  extraTables: extra,
}, null, 2))
console.log(`importado: ${core.length} tabelas centrais, ${Object.keys(extra).length} tabelas extras`)
