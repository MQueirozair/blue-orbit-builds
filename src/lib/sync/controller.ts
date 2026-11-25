import { emptyDb } from '../db/repository'
import { store } from '../store'
import { DriveConflictError, createBackupCopy, downloadMaster, uploadMaster } from './drive'
import { mergeSnapshots } from './merge'
import { serializeMaster } from './master'
import { authorize } from './oauth'

export type SyncStatus = 'idle' | 'offline' | 'syncing' | 'synced' | 'error'
export type SyncResult = { status: SyncStatus; conflicts: number; message?: string }

const listeners = new Set<(status: SyncStatus) => void>()
let current: SyncStatus = 'idle'

function publish(status: SyncStatus) {
  current = status
  listeners.forEach((fn) => fn(status))
}

export function onSyncStatus(fn: (status: SyncStatus) => void): () => void {
  listeners.add(fn)
  fn(current)
  return () => listeners.delete(fn)
}

export async function syncNow(): Promise<SyncResult> {
  publish('syncing')
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    publish('offline')
    return { status: 'offline', conflicts: 0 }
  }

  let conflicts = 0
  try {
    const session = await authorize()
    let remote = await downloadMaster(session)
    if (!remote) remote = { db: emptyDb(), revisionId: '' }

    let revisionId = remote.revisionId
    let merged = mergeSnapshots(store.get(), remote.db)
    conflicts = merged.conflicts.length
    store.applyRemote(merged.db)

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const nextRevision = await uploadMaster(session, serializeMaster(store.get()), revisionId || undefined)
        await createBackupCopy(session, serializeMaster(store.get()), new Date().toISOString())
        store.clearPending()
        publish('synced')
        return { status: 'synced', conflicts }
      } catch (error) {
        if (error instanceof DriveConflictError && attempt < 2) {
          merged = mergeSnapshots(store.get(), error.remote)
          conflicts += merged.conflicts.length
          store.applyRemote(merged.db)
          revisionId = error.revisionId
          continue
        }
        throw error
      }
    }

    throw new Error('sync: limite de tentativas atingido')
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro desconhecido na sincronização'
    publish('error')
    return { status: 'error', conflicts, message }
  }
}

export function startAutoSync(intervalMs = 60_000): () => void {
  const timer = setInterval(() => void syncNow(), intervalMs)
  const online = () => void syncNow()
  window.addEventListener('online', online)
  return () => {
    clearInterval(timer)
    window.removeEventListener('online', online)
  }
}
