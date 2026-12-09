/** Traduz erros do Supabase/Postgres para uma frase útil em português. */
export function cloudErrorMessage(error: unknown, fallback: string): string {
  const raw = error instanceof Error
    ? error.message
    : error && typeof error === 'object' && typeof (error as { message?: unknown }).message === 'string'
      ? String((error as { message: string }).message)
      : ''
  const message = raw || fallback
  if (/does not exist|não existe|relation .* not found|42P01/i.test(message)) {
    return 'A tabela mrq_records não existe no Supabase. Execute a migração 20261206000000_create_mrq_records.sql no SQL Editor.'
  }
  if (/row-level security|permission denied|42501/i.test(message)) {
    return 'O Supabase bloqueou o acesso (RLS). Entre com o Google e confira a política mrq_records_owner.'
  }
  if (/JWT|token|session|auth/i.test(message) && /expired|invalid|missing/i.test(message)) {
    return 'Sessão do Supabase expirada. Clique em “Conectar Supabase” e entre de novo.'
  }
  if (/Failed to fetch|NetworkError|network/i.test(message)) {
    return 'Sem conexão com o Supabase. Verifique a internet e tente de novo.'
  }
  return message
}
