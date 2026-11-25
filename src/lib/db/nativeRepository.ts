import type { DB } from '../types'
import { emptyDb, type Repository } from './repository'

export type MrqDbBridge = {
  load(): Promise<DB | null>
  save(db: DB): Promise<boolean>
}

declare global {
  interface Window {
    mrqDb?: MrqDbBridge
  }
}

/** Adaptador usado no Electron: a ponte exposta pelo preload fala com o SQLite no processo principal. */
export class NativeRepository implements Repository {
  constructor(private bridge?: MrqDbBridge) {}

  private get ipc(): MrqDbBridge {
    const bridge = this.bridge ?? window.mrqDb
    if (!bridge) throw new Error('Ponte nativa do banco indisponível')
    return bridge
  }

  async load(): Promise<DB> {
    const loaded = await this.ipc.load()
    return loaded && Array.isArray(loaded.songs) && Array.isArray(loaded.repertoires) ? loaded : emptyDb()
  }

  async save(db: DB): Promise<boolean> {
    try {
      return await this.ipc.save(structuredClone(db))
    } catch {
      return false
    }
  }
}
