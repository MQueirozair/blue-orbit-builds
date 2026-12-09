import type { DB, EntityName } from '../types'

export type Conflict = {
  entity: EntityName
  recordId: string
  localAt: string
  remoteAt: string
  winner: 'local' | 'remote'
}

export type MergeResult = { db: DB; conflicts: Conflict[]; applied: number }

type RecordLike = { id: string; updatedAt?: string; deletedAt?: string }

const COLLECTIONS: Exclude<EntityName, 'user'>[] = ['songs', 'repertoires', 'groups', 'notes', 'comments', 'churchEvents']

const timestamp = (record: RecordLike): string => record.updatedAt ?? ''
const deletedAt = (record: RecordLike): string => record.deletedAt ?? ''

/** Aplica o snapshot remoto sobre o local. updatedAt maior vence; empate vence local. */
export function mergeSnapshots(local: DB, remote: DB): MergeResult {
  const db = structuredClone(local)
  const conflicts: Conflict[] = []
  let applied = 0

  for (const entity of COLLECTIONS) {
    const localList = ((db[entity] as RecordLike[] | undefined) ?? [])
    const remoteList = (remote[entity] as RecordLike[]) ?? []
    const remoteById = new Map(remoteList.map(record => [record.id, record]))
    const result: RecordLike[] = []

    for (const localRecord of localList) {
      const remoteRecord = remoteById.get(localRecord.id)
      if (!remoteRecord) {
        result.push(localRecord)
        continue
      }
      remoteById.delete(localRecord.id)

      const localAt = timestamp(localRecord)
      const remoteAt = timestamp(remoteRecord)
      const localDeleted = deletedAt(localRecord)
      const remoteDeleted = deletedAt(remoteRecord)
      const effectiveLocal = localDeleted > localAt ? localDeleted : localAt
      const effectiveRemote = remoteDeleted > remoteAt ? remoteDeleted : remoteAt

      if (effectiveRemote > effectiveLocal) {
        applied += 1
        if (remoteDeleted > remoteAt && remoteDeleted > localAt) continue
        result.push(remoteRecord)
        conflicts.push({ entity, recordId: localRecord.id, localAt, remoteAt, winner: 'remote' })
      } else if (localDeleted > localAt && localDeleted > remoteAt) {
        applied += 1
        continue
      } else {
        result.push(localRecord)
      }
    }

    for (const remoteRecord of remoteById.values()) {
      if (deletedAt(remoteRecord) > timestamp(remoteRecord)) continue
      result.push(remoteRecord)
      applied += 1
    }

    Object.assign(db, { [entity]: result })
  }

  const localUser = db.user as typeof db.user & { updatedAt?: string }
  const remoteUser = remote.user as typeof remote.user & { updatedAt?: string }
  if ((remoteUser.updatedAt ?? '') > (localUser.updatedAt ?? '')) {
    db.user = structuredClone(remote.user)
    applied += 1
    conflicts.push({
      entity: 'user', recordId: 'user',
      localAt: localUser.updatedAt ?? '', remoteAt: remoteUser.updatedAt ?? '',
      winner: 'remote',
    })
  }

  db.pending = []
  return { db, conflicts, applied }
}
