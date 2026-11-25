import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mapSong, mapSourceFiles } from './import-mapper.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const SONGS_JSON = process.env.SONGS_JSON || 'C:/Users/EST/Documents/mrq-cifras-backup-2026-11-05.json'
const CODE_JSON = process.env.CODE_JSON || 'C:/Users/EST/Documents/Projeto Padrão/replica-skill/base44-code.json'
const DRY_RUN = process.argv.includes('--dry-run')

function loadEnvFile(file) {
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!match || match[2] === '') continue
    const [, key, raw] = match
    const value = raw.replace(/^['"]|['"]$/g, '')
    if (!(key in process.env)) process.env[key] = value
  }
}

function readJson(path) {
  if (!existsSync(path)) throw new Error(`Arquivo não encontrado: ${path}`)
  return JSON.parse(readFileSync(path, 'utf8'))
}

function uniqueCount(rows, key) {
  return new Set(rows.map((row) => row[key])).size
}

async function upsert(baseUrl, table, rows, conflict, headers) {
  const size = 50
  for (let index = 0; index < rows.length; index += size) {
    const chunk = rows.slice(index, index + size)
    const response = await fetch(`${baseUrl}/rest/v1/${table}?on_conflict=${conflict}`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(chunk),
    })
    if (!response.ok) {
      throw new Error(`${table}: HTTP ${response.status} ${await response.text()}`)
    }
  }
  return rows.length
}

async function main() {
  const backup = readJson(SONGS_JSON)
  const dump = readJson(CODE_JSON)
  const songs = Object.values(backup.songs || {}).map(mapSong)
  const files = mapSourceFiles(dump)

  if (!backup.songs || songs.length === 0) throw new Error('Nenhuma música encontrada no backup')
  if (files.length === 0) throw new Error('Nenhum arquivo encontrado no dump')
  if (uniqueCount(songs, 'id') !== songs.length) throw new Error('IDs de música duplicados no backup')
  if (uniqueCount(files, 'path') !== files.length) throw new Error('Paths duplicados no dump')

  console.log(`${songs.length} songs`)
  console.log(`${files.length} source files`)
  console.log(`example: ${songs[0].title} / ${songs[0].artist} (${songs[0].created_at})`)

  if (DRY_RUN) {
    console.log('dry-run: nenhuma requisição enviada')
    return
  }

  loadEnvFile(resolve(ROOT, '.env.local'))
  loadEnvFile(resolve(ROOT, '.env'))

  const baseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  if (!baseUrl || !serviceKey) {
    throw new Error('Defina SUPABASE_URL (ou VITE_SUPABASE_URL) e SUPABASE_SERVICE_ROLE_KEY em .env.local')
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  }

  const insertedSongs = await upsert(baseUrl, 'songs', songs, 'id', headers)
  const insertedFiles = await upsert(baseUrl, 'base44_source_files', files, 'path', headers)
  console.log(`upserted ${insertedSongs} songs and ${insertedFiles} source files`)
}

main().catch((error) => {
  console.error(error.message || error)
  process.exitCode = 1
})
