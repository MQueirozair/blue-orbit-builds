export { emptyDb, type EntityName, type Repository, type SyncMeta, type SyncOp } from './repository'
export { WebRepository } from './webRepository'
export { NativeRepository, type MrqDbBridge } from './nativeRepository'
import { NativeRepository } from './nativeRepository'
import { WebRepository } from './webRepository'
import type { Repository } from './repository'

/** Escolhe o banco nativo no Electron e o IndexedDB na web. */
export function createRepository(): Repository {
  return window.mrqDb ? new NativeRepository() : new WebRepository('mrq-cifras-local')
}
