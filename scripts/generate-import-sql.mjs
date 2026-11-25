import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { mapSong, mapSourceFiles } from './import-mapper.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const SONGS_JSON = process.env.SONGS_JSON || 'C:/Users/EST/Documents/mrq-cifras-backup-2026-11-05.json'
const CODE_JSON = process.env.CODE_JSON || 'C:/Users/EST/Documents/Projeto Padrão/replica-skill/base44-code.json'
const OUT_DIR = resolve(ROOT, 'data')

function readJson(path) {
  if (!existsSync(path)) throw new Error(`Arquivo não encontrado: ${path}`)
  return JSON.parse(readFileSync(path, 'utf8'))
}

function tagFor(text, base) {
  let tag = `$${base}$`
  let n = 1
  while (text.includes(tag)) tag = `$${base}${n++}$`
  return tag
}

function write(name, sql) {
  const path = resolve(OUT_DIR, name)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, sql, 'utf8')
  console.log(`${name}: ${Buffer.byteLength(sql, 'utf8')} bytes`)
}

const backup = readJson(SONGS_JSON)
const dump = readJson(CODE_JSON)
const songs = Object.values(backup.songs || {}).map(mapSong)
const files = mapSourceFiles(dump)

if (!songs.length || !files.length) throw new Error('Backup ou dump vazio')

const songsJson = JSON.stringify(songs)
const filesJson = JSON.stringify(files)
const songsTag = tagFor(songsJson, 'mrq_songs')
const filesTag = tagFor(filesJson, 'mrq_files')

const songsSql = `-- Cifras do backup real (${songs.length} músicas). Gerado localmente; não commitar.\n` +
  `insert into public.songs (id, title, artist, "key", genre, type, bpm, time_signature, capo, duration, level, youtube_url, content, created_at, updated_at)\n` +
  `select x.id, x.title, x.artist, x."key", x.genre, x.type, x.bpm, x.time_signature, x.capo, x.duration, x.level, x.youtube_url, x.content, x.created_at, x.updated_at\n` +
  `from jsonb_to_recordset(${songsTag}${songsJson}${songsTag}::jsonb) as x(\n` +
  `  id text, title text, artist text, "key" text, genre text, type text, bpm integer,\n` +
  `  time_signature text, capo integer, duration text, level text, youtube_url text,\n` +
  `  content text, created_at timestamptz, updated_at timestamptz\n` +
  `)\n` +
  `on conflict (id) do update set\n` +
  `  title = excluded.title, artist = excluded.artist, "key" = excluded."key",\n` +
  `  genre = excluded.genre, type = excluded.type, bpm = excluded.bpm,\n` +
  `  time_signature = excluded.time_signature, capo = excluded.capo,\n` +
  `  duration = excluded.duration, level = excluded.level, youtube_url = excluded.youtube_url,\n` +
  `  content = excluded.content, updated_at = excluded.updated_at;\n`

const filesSql = `-- Dump de código Base44 (${files.length} arquivos), só como referência. Gerado localmente; não commitar.\n` +
  `insert into public.base44_source_files (path, content)\n` +
  `select x.path, x.content\n` +
  `from jsonb_to_recordset(${filesTag}${filesJson}${filesTag}::jsonb) as x(path text, content text)\n` +
  `on conflict (path) do update set content = excluded.content, updated_at = now();\n`

write('supabase-import-songs.sql', songsSql)
write('supabase-import-files.sql', filesSql)
