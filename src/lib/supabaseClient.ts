import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const SUPABASE_URL_KEY = 'VITE_SUPABASE_URL'
const SUPABASE_ANON_KEY_KEY = 'VITE_SUPABASE_ANON_KEY'

type ViteEnv = {
  readonly [key: string]: string | undefined
}

function env(key: string): string {
  const envBag = (import.meta as unknown as { env?: ViteEnv }).env
  const value = envBag?.[key]
  return typeof value === 'string' ? value : ''
}

let cached: SupabaseClient | null | undefined

/**
 * Cliente Supabase (Auth + Storage). Retorna `null` quando as variaveis
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY ainda nao foram configuradas,
 * mantendo o app local-only sem quebrar a navegacao.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (cached !== undefined) return cached
  const url = env(SUPABASE_URL_KEY).trim()
  const anonKey = env(SUPABASE_ANON_KEY_KEY).trim()
  cached = url && anonKey ? createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  }) : null
  return cached
}

export { SUPABASE_URL_KEY, SUPABASE_ANON_KEY_KEY }
