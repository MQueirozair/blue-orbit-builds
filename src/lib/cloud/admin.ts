import { getSupabaseClient } from '../supabaseClient'
import { getCloudUser } from './auth'
import { cloudErrorMessage } from './errors'
import { rowsToRecords, type CloudRecord } from './records'

export const CLOUD_TABLE = 'mrq_records'

export type CloudAdminRow = CloudRecord & { size: number }

function clientOrThrow() {
  const client = getSupabaseClient()
  if (!client) {
    throw new Error('Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY em .env.local.')
  }
  return client
}

async function ownerId(): Promise<string> {
  const user = await getCloudUser()
  if (!user) throw new Error('Conecte sua conta Google do Supabase para acessar o banco online.')
  return user.id
}

export function parseRecordJson(raw: string): Record<string, unknown> {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw new Error('JSON inválido. Confira vírgulas, aspas e chaves.')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('O registro precisa ser um objeto JSON, por exemplo { "id": "..." }.')
  }
  return value as Record<string, unknown>
}

export async function listCloudRows(entity: string, limit = 500): Promise<CloudAdminRow[]> {
  const client = clientOrThrow()
  const { data, error } = await client
    .from(CLOUD_TABLE)
    .select('entity,record_id,data,client_updated_at,deleted_at')
    .eq('entity', entity)
    .order('client_updated_at', { ascending: false, nullsFirst: false })
    .limit(limit)
  if (error) throw new Error(cloudErrorMessage(error, 'Não foi possível ler o Supabase.'))
  return rowsToRecords(data ?? []).map((record) => ({ ...record, size: JSON.stringify(record.data).length }))
}

export async function cloudCounts(entities: string[]): Promise<Record<string, number>> {
  const client = clientOrThrow()
  const pairs = await Promise.all(entities.map(async (entity) => {
    const { count, error } = await client
      .from(CLOUD_TABLE)
      .select('record_id', { count: 'exact', head: true })
      .eq('entity', entity)
    if (error) throw new Error(cloudErrorMessage(error, 'Não foi possível contar os registros.'))
    return [entity, count ?? 0] as const
  }))
  return Object.fromEntries(pairs)
}

export async function saveCloudRow(entity: string, recordId: string, data: Record<string, unknown>): Promise<void> {
  const client = clientOrThrow()
  const id = await ownerId()
  const now = new Date().toISOString()
  const deletedAt = typeof data.deletedAt === 'string' ? data.deletedAt : null
  const { error } = await client.from(CLOUD_TABLE).upsert({
    owner_id: id,
    entity,
    record_id: recordId,
    data: { ...data, updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : now },
    client_updated_at: typeof data.updatedAt === 'string' ? data.updatedAt : now,
    deleted_at: deletedAt,
    synced_at: now,
  }, { onConflict: 'owner_id,entity,record_id' })
  if (error) throw new Error(cloudErrorMessage(error, 'Não foi possível salvar o registro no Supabase.'))
}

export async function createCloudRow(entity: string, recordId: string, data: Record<string, unknown>): Promise<void> {
  await saveCloudRow(entity, recordId, data)
}

export async function deleteCloudRow(entity: string, recordId: string): Promise<void> {
  const client = clientOrThrow()
  const { error } = await client.from(CLOUD_TABLE).delete().eq('entity', entity).eq('record_id', recordId)
  if (error) throw new Error(cloudErrorMessage(error, 'Não foi possível excluir o registro no Supabase.'))
}
