import type { DB, EntityName, SyncMeta, SyncOp } from '../types'

export type { EntityName, SyncMeta, SyncOp } from '../types'

export interface Repository {
  load(): Promise<DB>
  save(db: DB): Promise<boolean>
}

export function emptyDb(): DB {
  return {
    songs: [],
    repertoires: [],
    groups: [],
    notes: [],
    comments: [],
    churchEvents: [],
    zoomLocked: true,
    user: { name: 'Músico', email: 'musico@mrqcifras.local', role: 'user' },
    pending: [],
    sync: {},
  }
}
