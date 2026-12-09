import type { User } from '@supabase/supabase-js'
import { getSupabaseClient } from '../supabaseClient'

export type CloudUser = {
  id: string
  email: string
  name: string
  picture: string
}

/** Marca a aba que iniciou o login Google do Supabase (o retorno também usa `?code`). */
const PENDING_KEY = 'mrqcifras.cloud.pending'

export function isCloudConfigured(): boolean {
  return getSupabaseClient() !== null
}

function toCloudUser(user: User | null | undefined): CloudUser | null {
  if (!user) return null
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const text = (key: string) => (typeof meta[key] === 'string' ? (meta[key] as string) : '')
  const email = user.email ?? ''
  return {
    id: user.id,
    email,
    name: text('full_name') || text('name') || email.split('@')[0] || 'Músico',
    picture: text('avatar_url') || text('picture'),
  }
}

/** Usuário Google conectado ao Supabase (sessão separada do login local do app). */
export async function getCloudUser(): Promise<CloudUser | null> {
  const client = getSupabaseClient()
  if (!client) return null
  try {
    const { data } = await client.auth.getSession()
    return toCloudUser(data.session?.user)
  } catch {
    return null
  }
}

/**
 * Abre o consentimento Google do Supabase. A sessão fica guardada pelo próprio
 * supabase-js; ao voltar, o app detecta o retorno antes do callback de login local.
 */
export async function signInCloudWithGoogle(): Promise<void> {
  const client = getSupabaseClient()
  if (!client) {
    throw new Error('Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY em .env.local.')
  }
  sessionStorage.setItem(PENDING_KEY, '1')
  const redirectTo = `${window.location.origin}/account`
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, queryParams: { prompt: 'select_account' } },
  })
  if (error) {
    sessionStorage.removeItem(PENDING_KEY)
    throw error
  }
}

export async function signOutCloud(): Promise<void> {
  const client = getSupabaseClient()
  if (!client) return
  await client.auth.signOut().catch(() => undefined)
}

function cleanCallbackUrl(): void {
  const url = new URL(window.location.href)
  for (const key of ['code', 'state', 'error', 'error_code', 'error_description']) url.searchParams.delete(key)
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
}

/**
 * Consome o retorno do OAuth do Supabase quando foi esta aba que iniciou o login.
 * Devolve true quando o código era da nuvem (e já foi trocado pela sessão).
 */
export async function handleCloudAuthCallback(): Promise<boolean> {
  const client = getSupabaseClient()
  if (!client) return false
  if (sessionStorage.getItem(PENDING_KEY) !== '1') return false
  sessionStorage.removeItem(PENDING_KEY)

  const params = new URLSearchParams(window.location.search)
  const failure = params.get('error_description') || params.get('error')
  const hadCode = params.has('code')
  if (failure) {
    cleanCallbackUrl()
    throw new Error(failure)
  }
  if (!hadCode) return false

  const { data, error } = await client.auth.getSession()
  cleanCallbackUrl()
  if (error) throw error
  return !!data.session
}

/** Avisa sempre que a sessão do Supabase entra ou sai. */
export function onCloudAuth(fn: (user: CloudUser | null) => void): () => void {
  const client = getSupabaseClient()
  if (!client) {
    fn(null)
    return () => undefined
  }
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    fn(toCloudUser(session?.user))
  })
  void getCloudUser().then(fn)
  return () => data.subscription.unsubscribe()
}
