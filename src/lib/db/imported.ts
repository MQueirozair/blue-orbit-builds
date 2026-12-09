import type { DB } from '../types'
import { mergeSnapshots } from '../sync/merge'
import { store } from '../store'

/** Marca de que a base importada já foi ligada neste dispositivo. */
export const IMPORTED_DB_KEY = 'mrqcifras.importedDb'
/** Base real: 233 cifras trazidas do backup em 2025-11-05. */
export const IMPORTED_DB_FILE = 'imports/mrq-cifras-local-db.json'

export type ImportOutcome = {
  connected: boolean
  songs: number
  reason?: 'already' | 'invalid' | 'load' | 'storage'
}

type Loader = () => Promise<unknown>

const defaultLoader: Loader = () => import('../../../imports/mrq-cifras-local-db.json')

/** Confere o formato mínimo do snapshot antes de encostar no estado do app. */
export function isImportedDb(value: unknown): value is DB {
  if (!value || typeof value !== 'object') return false
  const db = value as Partial<DB>
  const lists = [db.songs, db.repertoires, db.groups, db.notes, db.comments]
  if (!lists.every(Array.isArray)) return false
  if (!Array.isArray(db.songs) || db.songs.length === 0) return false
  return db.songs.every((row) => !!row
    && typeof row.id === 'string'
    && typeof row.title === 'string'
    && typeof row.content === 'string')
}

type ReadResult = { ok: true; db: DB } | { ok: false; reason: 'load' | 'invalid' }

async function readSnapshot(loader: Loader): Promise<ReadResult> {
  try {
    const loaded = await loader()
    const value = (loaded as { default?: unknown })?.default ?? loaded
    return isImportedDb(value) ? { ok: true, db: value } : { ok: false, reason: 'invalid' }
  } catch {
    return { ok: false, reason: 'load' }
  }
}

/** Carrega o JSON da base, aceitando módulo (`{ default }`) ou objeto direto. */
export async function loadImportedDb(loader: Loader = defaultLoader): Promise<DB | null> {
  const result = await readSnapshot(loader)
  return result.ok ? result.db : null
}

export function importedApplied(): boolean {
  try {
    return localStorage.getItem(IMPORTED_DB_KEY) === '1'
  } catch {
    return false
  }
}

function markApplied() {
  try {
    localStorage.setItem(IMPORTED_DB_KEY, '1')
  } catch { /* modo privado: a base entra nesta sessão mesmo sem marca */ }
}

/**
 * Liga o app à base de dados real: mescla as cifras importadas com o que já
 * existe no dispositivo. Repertórios, grupos, notas e perfil locais ficam intactos.
 */
export async function connectImportedDatabase(options: { loader?: Loader; force?: boolean } = {}): Promise<ImportOutcome> {
  if (!options.force && importedApplied()) return { connected: false, songs: 0, reason: 'already' }

  const result = await readSnapshot(options.loader ?? defaultLoader)
  if (!result.ok) return { connected: false, songs: 0, reason: result.reason }
  const imported = result.db

  const merged = mergeSnapshots(store.get(), imported).db
  if (!store.applySnapshot(merged)) return { connected: false, songs: 0, reason: 'storage' }

  markApplied()
  return { connected: true, songs: imported.songs.length }
}
