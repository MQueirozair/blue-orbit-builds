import { createStore, get, set } from 'idb-keyval'
import type { DB } from '../types'
import { emptyDb, type Repository } from './repository'

export class WebRepository implements Repository {
  private store

  constructor(key: string) {
    this.key = key
    this.store = createStore('mrq-cifras', 'local')
  }

  private key: string

  async load(): Promise<DB> {
    const value = await get<DB>(this.key, this.store)
    return value ?? emptyDb()
  }

  async save(db: DB): Promise<boolean> {
    try {
      await set(this.key, structuredClone(db), this.store)
      return true
    } catch {
      return false
    }
  }
}
