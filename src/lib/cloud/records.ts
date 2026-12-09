import type { DB } from '../types'
import { parseMaster, serializeMaster } from '../sync/master'

/** Uma linha da tabela public.mrq_records. */
export type CloudRow = {
  entity: string
  record_id: string
  data: unknown
  client_updated_at: string | null
  deleted_at: string | null
}

/** Registro normalizado, independente do formato que vem do Postgres. */
export type CloudRecord = {
  entity: string
  recordId: string
  data: Record<string, unknown>
  updatedAt: string | null
  deletedAt: string | null
}

export const CORE_ENTITIES = ['songs', 'repertoires', 'groups', 'notes', 'comments', 'churchEvents', 'user'] as const

/** O perfil é único por conta; reaproveita o id usado pela fila local (`user/profile`). */
export const USER_RECORD_ID = 'profile'

/** Converte qualquer data aceita pelo JS para ISO UTC (formato comparável entre aparelhos). */
function iso(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}

function objectOrEmpty(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return structuredClone(value as Record<string, unknown>)
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>
    } catch {
      // conteúdo inválido: vira objeto vazio em vez de derrubar o sync
    }
  }
  return {}
}

export function recordKey(entity: string, recordId: string): string {
  return `${entity}\u0000${recordId}`
}

export function cloudRecordId(entity: string, row: Record<string, unknown>): string {
  if (entity === 'user') return USER_RECORD_ID
  const id = row.id
  return typeof id === 'string' ? id : ''
}

/** Snapshot do banco local → linhas da nuvem (inclui tombstones, para propagar exclusões). */
export function dbToRecords(db: DB): CloudRecord[] {
  const file = serializeMaster(db)
  const records: CloudRecord[] = []
  for (const [entity, rows] of Object.entries(file.tables)) {
    for (const value of rows) {
      const data = objectOrEmpty(value)
      const recordId = cloudRecordId(entity, data)
      if (!recordId) continue
      records.push({
        entity,
        recordId,
        data,
        updatedAt: iso(data.updatedAt) ?? iso(file.updatedAt),
        deletedAt: iso(data.deletedAt),
      })
    }
  }
  return records
}

/** Linhas do Supabase → registros normalizados. */
export function rowsToRecords(rows: CloudRow[]): CloudRecord[] {
  return rows.map((row) => {
    const data = objectOrEmpty(row.data)
    // O tombstones pode existir só na coluna; espelha no JSON para o merge.
    if (!data.deletedAt && row.deleted_at) data.deletedAt = iso(row.deleted_at) ?? row.deleted_at
    if (!data.updatedAt && row.client_updated_at) data.updatedAt = iso(row.client_updated_at) ?? row.client_updated_at
    return {
      entity: row.entity,
      recordId: row.record_id,
      data,
      updatedAt: iso(row.client_updated_at) ?? iso(data.updatedAt),
      deletedAt: iso(row.deleted_at) ?? iso(data.deletedAt),
    }
  })
}

/** Registros da nuvem → banco no formato `DB`, reaproveitando a validação do mestre. */
export function recordsToDb(records: CloudRecord[]): DB {
  const tables: Record<string, unknown[]> = {}
  for (const entity of CORE_ENTITIES) tables[entity] = []
  let latest = 0

  for (const record of records) {
    const data = objectOrEmpty(record.data)
    if (record.entity === 'user') {
      data.email ??= ''
    } else {
      data.id ??= record.recordId
    }
    if (record.updatedAt) data.updatedAt = record.updatedAt
    else if (!data.updatedAt) data.updatedAt = new Date().toISOString()
    if (record.deletedAt) data.deletedAt = record.deletedAt
    else delete data.deletedAt
    ;(tables[record.entity] ??= []).push(data)
    const time = Date.parse(String(data.updatedAt))
    if (Number.isFinite(time) && time > latest) latest = time
  }

  const updatedAt = new Date(latest || Date.now()).toISOString()
  return parseMaster(JSON.stringify({ schemaVersion: 1, updatedAt, tables }))
}

/** Junta listas de registros mantendo a última ocorrência de cada chave. */
export function dedupeRecords(records: CloudRecord[]): CloudRecord[] {
  const map = new Map<string, CloudRecord>()
  for (const record of records) map.set(recordKey(record.entity, record.recordId), record)
  return [...map.values()]
}
