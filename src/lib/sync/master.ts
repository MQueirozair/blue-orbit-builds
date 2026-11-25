import type { DB, EntityName } from '../types'

export const MASTER_FILENAME = 'mrq-cifras-master.json'
export const BACKUP_FOLDER = 'MRQ Cifras/backups'

const CORE: EntityName[] = ['songs', 'repertoires', 'groups', 'notes', 'comments', 'user']
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/

export type MasterFile = {
  schemaVersion: 1
  updatedAt: string
  tables: Record<EntityName, unknown[]> & Record<string, unknown[]>
}

const invalid = (): never => {
  throw new Error('master inválido')
}

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : invalid())

export function serializeMaster(db: DB): MasterFile {
  const tables: Record<string, unknown[]> = {}
  for (const name of CORE) {
    tables[name] = name === 'user' ? [structuredClone(db.user)] : structuredClone(db[name] as unknown[])
  }
  for (const [name, rows] of Object.entries(db.sync.extraTables ?? {})) {
    if (!CORE.includes(name as EntityName)) tables[name] = structuredClone(rows)
  }
  return { schemaVersion: 1, updatedAt: new Date().toISOString(), tables: tables as MasterFile['tables'] }
}

export function parseMaster(raw: string): DB {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    invalid()
  }
  if (value === null || typeof value !== 'object') invalid()
  const file = value as Partial<MasterFile>
  if (file.schemaVersion !== 1) invalid()
  if (typeof file.updatedAt !== 'string' || !ISO.test(file.updatedAt) || Number.isNaN(Date.parse(file.updatedAt))) invalid()
  if (file.tables === null || typeof file.tables !== 'object') invalid()
  const tables = file.tables as Record<string, unknown>
  for (const name of CORE) asArray(tables[name])

  const db: DB = {
    songs: structuredClone(tables.songs) as DB['songs'],
    repertoires: structuredClone(tables.repertoires) as DB['repertoires'],
    groups: structuredClone(tables.groups) as DB['groups'],
    notes: structuredClone(tables.notes) as DB['notes'],
    comments: structuredClone(tables.comments) as DB['comments'],
    zoomLocked: false,
    user: (asArray(tables.user)[0] ?? {}) as DB['user'],
    pending: [],
    sync: { lastMasterUpdatedAt: file.updatedAt, extraTables: {} },
  }
  for (const [name, rows] of Object.entries(tables)) {
    if (!CORE.includes(name as EntityName)) db.sync.extraTables![name] = structuredClone(asArray(rows))
  }
  return db
}
