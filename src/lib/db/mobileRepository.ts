import type { SQLiteDBConnection } from '@capacitor-community/sqlite'
import type { DB } from '../types'
import { emptyDb, type Repository } from './repository'

const DB_NAME = 'mrq-cifras.db'
const KEY = 'db'

/** Banco SQLite no dispositivo, atrás da ponte nativa do Capacitor. */
export class MobileRepository implements Repository {
  private connection?: SQLiteDBConnection
  private opening?: Promise<SQLiteDBConnection>

  private async open(): Promise<SQLiteDBConnection> {
    if (this.connection) return this.connection
    this.opening ??= (async () => {
      const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite')
      const connection = await new SQLiteConnection(CapacitorSQLite)
        .createConnection(DB_NAME, false, 'no-encryption', 1, false)
      await connection.open()
      await connection.execute('CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);')
      this.connection = connection
      return connection
    })()
    return this.opening
  }

  async load(): Promise<DB> {
    try {
      const connection = await this.open()
      const result = await connection.query('SELECT value FROM kv WHERE key = ?', [KEY])
      const raw = result.values?.[0]?.value
      return raw ? JSON.parse(raw) as DB : emptyDb()
    } catch {
      return emptyDb()
    }
  }

  async save(db: DB): Promise<boolean> {
    try {
      const connection = await this.open()
      await connection.run(
        'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [KEY, JSON.stringify(db)],
      )
      return true
    } catch {
      return false
    }
  }
}
