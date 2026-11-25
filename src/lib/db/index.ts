export { emptyDb, type EntityName, type Repository, type SyncMeta, type SyncOp } from './repository'
export { WebRepository } from './webRepository'
export { NativeRepository, type MrqDbBridge } from './nativeRepository'
export { MobileRepository } from './mobileRepository'
import { MobileRepository } from './mobileRepository'
import { NativeRepository } from './nativeRepository'
import { WebRepository } from './webRepository'
import type { Repository } from './repository'

/** Mobile > Electron > navegador. Um único banco por instalação. */
export function resolveRepository(): Repository {
  const capacitor = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean }
  }).Capacitor
  if (capacitor?.isNativePlatform?.()) return new MobileRepository()
  if (window.mrqDb) return new NativeRepository()
  return new WebRepository('mrq-cifras-local')
}

/** Nome anterior, mantido para os chamadores existentes. */
export function createRepository(): Repository {
  return resolveRepository()
}
