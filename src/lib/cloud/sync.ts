import { emptyDb } from '../db/repository'
import { getSupabaseClient } from '../supabaseClient'
import { store } from '../store'
import { mergeSnapshots } from '../sync/merge'
import { getCloudUser, isCloudConfigured } from './auth'
import { CLOUD_TABLE } from './admin'
import { cloudErrorMessage } from './errors'
import {
  dbToRecords, dedupeRecords, recordKey, recordsToDb, rowsToRecords,
  type CloudRecord, type CloudRow,
} from './records'

export type CloudStatus = 'idle' | 'offline' | 'syncing' | 'synced' | 'signedout' | 'error'
export type CloudResult = { status: CloudStatus; conflicts: number; message?: string }

const LAST_SYNC_KEY = 'mrqcifras.cloud.lastSync'
const CHUNK = 200

const listeners = new Set<(status: CloudStatus) => void>()
let current: CloudStatus = 'idle'
let inFlight: Promise<CloudResult> | null = null
let scheduled: number | null = null
let started = false

function publish(status: CloudStatus) {
  current = status
  listeners.forEach((fn) => fn(status))
}

export function onCloudStatus(fn: (status: CloudStatus) => void): () => void {
  listeners.add(fn)
  fn(current)
  return () => listeners.delete(fn)
}

export function getLastCloudSyncAt(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SYNC_KEY)
    const value = raw ? Number(raw) : NaN
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

function markSynced() {
  try {
    localStorage.setItem(LAST_SYNC_KEY, String(Date.now()))
  } catch {
    // storage indisponível: só não guarda a hora
  }
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false
}

/** Lê todas as linhas da conta e monta um banco. `null` quando a nuvem está vazia. */
export async function pullCloudRecords(): Promise<CloudRecord[] | null> {
  const client = getSupabaseClient()
  if (!client) return null
  const { data, error } = await client
    .from(CLOUD_TABLE)
    .select('entity,record_id,data,client_updated_at,deleted_at')
    .order('entity', { ascending: true })
    .order('record_id', { ascending: true })
  if (error) throw new Error(cloudErrorMessage(error, 'Não foi possível baixar os dados do Supabase.'))
  const rows = (data ?? []) as CloudRow[]
  return rows.length ? rowsToRecords(rows) : null
}

export async function pullCloudDb() {
  const records = await pullCloudRecords()
  return records ? recordsToDb(records) : null
}

/** Envia registros para a nuvem; tombstones também sobem para propagar exclusões. */
export async function pushCloudRecords(records: CloudRecord[]): Promise<number> {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase não configurado.')
  const user = await getCloudUser()
  if (!user) throw new Error('Conecte sua conta Google do Supabase para enviar os dados.')
  if (!records.length) return 0

  let sent = 0
  for (let start = 0; start < records.length; start += CHUNK) {
    const chunk = records.slice(start, start + CHUNK)
    const now = new Date().toISOString()
    const rows = chunk.map((record) => ({
      owner_id: user.id,
      entity: record.entity,
      record_id: record.recordId,
      data: record.data,
      client_updated_at: record.updatedAt,
      deleted_at: record.deletedAt,
      synced_at: now,
    }))
    const { error } = await client.from(CLOUD_TABLE).upsert(rows, { onConflict: 'owner_id,entity,record_id' })
    if (error) throw new Error(cloudErrorMessage(error, 'Não foi possível enviar os dados para o Supabase.'))
    sent += rows.length
  }
  return sent
}

/** Envia o banco local inteiro (usado pelo botão “Enviar tudo agora”). */
export async function pushAllCloud(): Promise<number> {
  const sent = await pushCloudRecords(dbToRecords(store.get()))
  markSynced()
  publish('synced')
  return sent
}

async function runSync(): Promise<CloudResult> {
  publish('syncing')
  if (!isCloudConfigured()) {
    publish('error')
    return { status: 'error', conflicts: 0, message: 'Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY em .env.local.' }
  }
  if (!isOnline()) {
    publish('offline')
    return { status: 'offline', conflicts: 0, message: 'Sem conexão: as alterações ficam na fila e sobem quando a internet voltar.' }
  }

  let conflicts = 0
  try {
    const user = await getCloudUser()
    if (!user) {
      publish('signedout')
      return { status: 'signedout', conflicts: 0, message: 'Conecte sua conta Google do Supabase para sincronizar.' }
    }

    const localBefore = dbToRecords(store.get())
    const remoteRecords = await pullCloudRecords()
    const remoteDb = remoteRecords ? recordsToDb(remoteRecords) : emptyDb()
    const merged = mergeSnapshots(store.get(), remoteDb)
    conflicts = merged.conflicts.length

    // O merge descarta tombstones do resultado final; eles voltam aqui para que a
    // exclusão feita neste aparelho chegue aos outros.
    const tombstones = [...localBefore, ...(remoteRecords ?? [])].filter((record) => record.deletedAt)
    const outgoing = dedupeRecords([...dbToRecords(merged.db), ...tombstones])

    store.applyRemote(merged.db)
    await pushCloudRecords(outgoing)
    store.clearPending()
    markSynced()
    publish('synced')
    return { status: 'synced', conflicts }
  } catch (error) {
    const message = cloudErrorMessage(error, 'Erro desconhecido na sincronização com o Supabase.')
    publish('error')
    return { status: 'error', conflicts, message }
  }
}

/** Uma sincronização por vez: chamadas simultâneas reaproveitam a mesma execução. */
export function syncCloud(): Promise<CloudResult> {
  if (inFlight) return inFlight
  inFlight = runSync().finally(() => { inFlight = null })
  return inFlight
}

export type DownloadResult = { ok: boolean; message: string }

/**
 * Traz o Supabase para a base local substituindo o que existe aqui.
 * O chamador deve confirmar antes: isso descarta alterações locais não enviadas.
 */
export async function downloadCloudToLocal(): Promise<DownloadResult> {
  if (!getSupabaseClient()) return { ok: false, message: 'Supabase não configurado.' }
  const user = await getCloudUser()
  if (!user) return { ok: false, message: 'Conecte sua conta Google do Supabase para baixar os dados.' }
  try {
    const remote = await pullCloudDb()
    if (!remote) return { ok: false, message: 'A nuvem está vazia para esta conta: envie seus dados primeiro.' }
    store.applySnapshot(remote)
    store.clearPending()
    markSynced()
    publish('synced')
    return { ok: true, message: 'Dados do Supabase gravados neste dispositivo.' }
  } catch (error) {
    const message = cloudErrorMessage(error, 'Não foi possível baixar os dados do Supabase.')
    publish('error')
    return { ok: false, message }
  }
}

/** Envia pouco depois de cada edição, para o outro aparelho ver logo. */
export function scheduleCloudSync(delayMs = 4_000): void {
  if (!isCloudConfigured() || inFlight) return
  if (store.pendingOps().length === 0) return
  if (scheduled !== null) window.clearTimeout(scheduled)
  scheduled = window.setTimeout(() => {
    scheduled = null
    if (store.pendingOps().length > 0) void syncCloud()
  }, delayMs)
}

export function startCloudAutoSync(intervalMs = 60_000): () => void {
  if (!isCloudConfigured() || started) return () => undefined
  started = true

  // A sessão pode ser criada depois do boot (login sem recarregar), por isso a
  // checagem fica dentro do tick.
  const tick = () => { void syncCloud() }

  const timer = window.setInterval(tick, intervalMs)
  const online = () => tick()
  const visibility = () => {
    if (document.visibilityState === 'hidden') tick()
  }
  window.addEventListener('online', online)
  document.addEventListener('visibilitychange', visibility)

  return () => {
    window.clearInterval(timer)
    window.removeEventListener('online', online)
    document.removeEventListener('visibilitychange', visibility)
    started = false
  }
}

export { recordKey }
