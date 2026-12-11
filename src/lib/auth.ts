import { useSyncExternalStore } from 'react'
import { isNativeApp, NATIVE_LOGIN_HINT, SITE_URL } from './platform'
import type { UserProfile } from './types'

/** Dono do projeto: acesso total, exibido como “Admin Plus”. */
export const OWNER = { name: 'Marcelo R. Queiroz', email: 'mrqstudio@gmail.com' } as const

export type Role = 'admin' | 'moderator' | 'leader' | 'user'

export type AuthSession = {
  name: string
  email: string
  picture?: string
  givenName?: string
  familyName?: string
  locale?: string
  emailVerified?: boolean
  googleSub?: string
  role: Role
  remember: boolean
  signedInAt: string
  provider: 'google' | 'local'
}

export type GoogleUserInfo = {
  sub?: string
  name?: string
  given_name?: string
  family_name?: string
  picture?: string
  email?: string
  email_verified?: boolean
  locale?: string
}

/** Campos que o Google realmente devolve com os escopos openid email profile. */
export function googleProfileFields(info: GoogleUserInfo | null | undefined) {
  return {
    name: String(info?.name || ''),
    givenName: String(info?.given_name || '') || undefined,
    familyName: String(info?.family_name || '') || undefined,
    picture: String(info?.picture || '') || undefined,
    email: String(info?.email || ''),
    emailVerified: info?.email_verified === true,
    googleSub: String(info?.sub || '') || undefined,
    locale: String(info?.locale || '') || undefined,
  }
}

export type Permission = { id: string; label: string; group: string; hint?: string }
export type Grants = Record<Role, string[]>

export const ROLES: { id: Role; label: string; hint: string }[] = [
  { id: 'admin', label: 'Administrador', hint: 'Acesso completo: pessoas, papéis, dados e sistema.' },
  { id: 'moderator', label: 'Moderador', hint: 'Cuida do acervo e da comunidade, sem mexer no sistema.' },
  { id: 'leader', label: 'Pr. Líder', hint: 'Prepara músicas, repertórios, escalas e ensaios.' },
  { id: 'user', label: 'Usuário', hint: 'Consulta cifras, participa e usa as ferramentas básicas.' },
]

export const PERMISSIONS: Permission[] = [
  { id: 'account.view', label: 'Ver minha conta', group: 'Conta e acesso' },
  { id: 'account.edit', label: 'Editar meu perfil', group: 'Conta e acesso' },
  { id: 'auth.manage', label: 'Gerenciar acessos e sessões', group: 'Conta e acesso', hint: 'Escolher quem entra e por quanto tempo.' },
  { id: 'songs.view', label: 'Ver cifras', group: 'Cifras' },
  { id: 'songs.create', label: 'Criar cifras', group: 'Cifras' },
  { id: 'songs.edit', label: 'Editar cifras', group: 'Cifras' },
  { id: 'songs.delete', label: 'Excluir cifras', group: 'Cifras' },
  { id: 'songs.import', label: 'Importar cifras da internet', group: 'Cifras' },
  { id: 'songs.export', label: 'Exportar cifras', group: 'Cifras' },
  { id: 'repertoires.view', label: 'Ver repertórios', group: 'Repertórios' },
  { id: 'repertoires.create', label: 'Criar repertórios', group: 'Repertórios' },
  { id: 'repertoires.edit', label: 'Editar repertórios', group: 'Repertórios' },
  { id: 'repertoires.delete', label: 'Excluir repertórios', group: 'Repertórios' },
  { id: 'repertoires.present', label: 'Apresentar setlist ao vivo', group: 'Repertórios' },
  { id: 'groups.view', label: 'Ver grupos', group: 'Grupos e escalas' },
  { id: 'groups.manage', label: 'Gerenciar grupos', group: 'Grupos e escalas' },
  { id: 'scale.manage', label: 'Gerenciar escala', group: 'Grupos e escalas' },
  { id: 'agenda.manage', label: 'Gerenciar agenda', group: 'Grupos e escalas' },
  { id: 'rehearsal.manage', label: 'Conduzir ensaio virtual', group: 'Comunicação' },
  { id: 'chat.write', label: 'Escrever no chat', group: 'Comunicação' },
  { id: 'polls.vote', label: 'Votar em enquetes', group: 'Comunicação' },
  { id: 'polls.manage', label: 'Criar enquetes', group: 'Comunicação' },
  { id: 'tools.transpose', label: 'Transpor cifras', group: 'Ferramentas' },
  { id: 'tools.harmony', label: 'Gerador de harmonia', group: 'Ferramentas' },
  { id: 'tools.chords', label: 'Dicionário de acordes', group: 'Ferramentas' },
  { id: 'tools.ai', label: 'Buscador com IA', group: 'Ferramentas' },
  { id: 'tools.mashup', label: 'Mesa de Retalhos', group: 'Ferramentas' },
  { id: 'tools.bible', label: 'Bíblia e devocional', group: 'Ferramentas' },
  { id: 'tools.devotional', label: 'Tempo com Deus', group: 'Ferramentas' },
  { id: 'admin.access', label: 'Abrir administração', group: 'Administração' },
  { id: 'admin.users', label: 'Gerenciar usuários', group: 'Administração' },
  { id: 'admin.roles', label: 'Definir papéis e privilégios', group: 'Administração' },
  { id: 'admin.content', label: 'Gerenciar conteúdo', group: 'Administração' },
  { id: 'admin.database', label: 'Acessar banco de dados', group: 'Administração' },
  { id: 'admin.system', label: 'Ver sistema e sincronização', group: 'Administração' },
  { id: 'admin.maintenance', label: 'Manutenção e limpeza', group: 'Administração' },
  { id: 'admin.audit', label: 'Ver auditoria', group: 'Administração' },
  { id: 'settings.edit', label: 'Alterar configurações', group: 'Sistema' },
  { id: 'storage.manage', label: 'Gerenciar armazenamento', group: 'Sistema' },
  { id: 'backup.manage', label: 'Backup e restauração', group: 'Sistema' },
]

const ALL = PERMISSIONS.map((p) => p.id)
const without = (ids: string[]) => ALL.filter((id) => !ids.includes(id))

export const DEFAULT_GRANTS: Grants = {
  admin: [...ALL],
  moderator: without(['auth.manage', 'admin.roles', 'admin.database', 'admin.system', 'admin.maintenance', 'admin.audit', 'storage.manage', 'backup.manage']),
  leader: [
    'account.view', 'songs.view', 'songs.create', 'songs.edit', 'songs.import', 'songs.export',
    'repertoires.view', 'repertoires.create', 'repertoires.edit', 'repertoires.present',
    'groups.view', 'scale.manage', 'agenda.manage', 'rehearsal.manage', 'polls.vote', 'chat.write',
    'tools.transpose', 'tools.harmony', 'tools.chords', 'tools.bible', 'tools.devotional',
  ],
  user: [
    'account.view', 'songs.view', 'songs.create', 'songs.edit', 'repertoires.view',
    'repertoires.present', 'groups.view', 'polls.vote', 'chat.write',
    'tools.transpose', 'tools.chords', 'tools.bible', 'tools.devotional',
  ],
}

const SESSION_KEY = 'mrqcifras.auth.session'
const GRANTS_KEY = 'mrqcifras.auth.grants'
const ROLES_KEY = 'mrqcifras.auth.roles'
const AUTH_EVENT = 'mrqcifras:auth'
const VERIFIER_KEY = 'mrqcifras.auth.verifier'
const STATE_KEY = 'mrqcifras.auth.state'
const REMEMBER_KEY = 'mrqcifras.auth.remember'

const validRoles: Role[] = ['admin', 'moderator', 'leader', 'user']

export function normalizeRole(value: string | undefined | null): Role {
  const raw = (value || '').trim().toLowerCase()
  if (raw === 'admin' || raw === 'administrador' || raw === 'admin plus') return 'admin'
  if (raw === 'moderator' || raw === 'moderador') return 'moderator'
  if (raw === 'leader' || raw === 'líder' || raw === 'lider' || raw === 'pr. líder' || raw === 'pr. lider') return 'leader'
  return 'user'
}

export function isOwnerEmail(email: string): boolean {
  return (email || '').trim().toLowerCase() === OWNER.email.toLowerCase()
}

export function isAdminPlus(session: AuthSession | null | undefined): boolean {
  return !!session && session.role === 'admin' && isOwnerEmail(session.email)
}

export function roleLabel(session: AuthSession | null | undefined): string {
  if (isAdminPlus(session)) return 'Admin Plus'
  return ROLES.find((r) => r.id === (session?.role ?? 'user'))?.label ?? 'Usuário'
}

function storage(remember: boolean): Storage {
  return remember ? localStorage : sessionStorage
}

function readRaw(): string | null {
  return localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY)
}

function parseSession(raw: string | null): AuthSession | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as AuthSession
    if (!value?.email || !value?.role) return null
    return { ...value, role: normalizeRole(value.role), remember: !!value.remember }
  } catch {
    return null
  }
}

let cached: AuthSession | null | undefined

function snapshot(): AuthSession | null {
  if (cached === undefined) cached = parseSession(readRaw())
  return cached
}

function emit() {
  cached = parseSession(readRaw())
  window.dispatchEvent(new Event(AUTH_EVENT))
}

export function getSession(): AuthSession | null {
  // Leitura direta: nada de cache aqui, para refletir limpezas feitas fora do app.
  return parseSession(readRaw())
}

export function saveSession(session: AuthSession) {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  storage(session.remember).setItem(SESSION_KEY, JSON.stringify(session))
  emit()
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  ;[VERIFIER_KEY, STATE_KEY, REMEMBER_KEY].forEach((k) => sessionStorage.removeItem(k))
  emit()
}

/** Leva a identidade autenticada para o cadastro local, inclusive a foto do Google. */
export function sessionProfileUpdates(session: AuthSession, current?: Partial<UserProfile>): Partial<UserProfile> {
  return {
    name: session.name,
    email: session.email,
    role: session.role,
    ...(current?.photo && !current.photoRemoved ? { photo: current.photo }
      : session.picture && !current?.photoRemoved ? { photo: session.picture } : {}),
    ...(session.givenName ? { givenName: session.givenName } : {}),
    ...(session.familyName ? { familyName: session.familyName } : {}),
    ...(session.locale ? { locale: session.locale } : {}),
    ...(session.emailVerified !== undefined ? { emailVerified: session.emailVerified } : {}),
    ...(session.googleSub ? { googleSub: session.googleSub } : {}),
  }
}

/** Entrada explícita sem Google: cria sessão local em vez de deixar o app entrar direto. */
export function signInLocal(remember = true): AuthSession {
  const session: AuthSession = {
    name: 'Músico', email: 'musico@mrqcifras.local', role: 'user', remember,
    signedInAt: new Date().toISOString(), provider: 'local',
  }
  saveSession(session)
  return session
}

export function useAuth() {
  const session = useSyncExternalStore(
    (fn) => {
      window.addEventListener('storage', fn)
      window.addEventListener(AUTH_EVENT, fn)
      return () => {
        window.removeEventListener('storage', fn)
        window.removeEventListener(AUTH_EVENT, fn)
      }
    },
    snapshot,
    () => null,
  )
  return { session, signOut: clearSession, can: (permission: string) => can(permission, session ?? localIdentity()) }
}

/** Identidade local salva no acervo (sem sessão Google): mantém oAdmin Plus no dispositivo. */
export function localIdentity(): AuthSession | null {
  try {
    const raw = localStorage.getItem('mrqcifras.v1')
    if (!raw) return null
    const user = (JSON.parse(raw) as { user?: { name?: string; email?: string; role?: string } }).user
    if (!user?.email) return null
    return {
      name: user.name || 'Músico', email: user.email, role: normalizeRole(user.role || 'user'),
      remember: false, signedInAt: '', provider: 'local',
    }
  } catch {
    return null
  }
}

export function can(permission: string, who: AuthSession | Role | null | undefined = getSession() ?? localIdentity()): boolean {
  const role: Role = typeof who === 'string' ? who : (who?.role ?? 'user')
  if (isAdminPlus(who && typeof who !== 'string' ? who : null) && role === 'admin') return true
  return readGrants()[role].includes(permission)
}

export function readGrants(): Grants {
  try {
    const raw = localStorage.getItem(GRANTS_KEY)
    if (!raw) return structuredClone(DEFAULT_GRANTS)
    const parsed = JSON.parse(raw) as Partial<Grants>
    return validRoles.reduce((acc, role) => {
      const ids = Array.isArray(parsed[role]) ? parsed[role]!.filter((id): id is string => typeof id === 'string' && ALL.includes(id)) : DEFAULT_GRANTS[role]
      acc[role] = [...ids]
      return acc
    }, {} as Grants)
  } catch {
    return structuredClone(DEFAULT_GRANTS)
  }
}

export function saveGrants(next: Grants): Grants {
  const clean = validRoles.reduce((acc, role) => {
    acc[role] = [...new Set(next[role] ?? [])].filter((id) => ALL.includes(id))
    return acc
  }, {} as Grants)
  localStorage.setItem(GRANTS_KEY, JSON.stringify(clean))
  window.dispatchEvent(new Event(AUTH_EVENT))
  return clean
}

export function setRoleGrants(role: Role, ids: string[]): Grants {
  return { ...readGrants(), [role]: [...new Set(ids)].filter((id) => ALL.includes(id)) }
}

export function resetGrants(): Grants {
  localStorage.removeItem(GRANTS_KEY)
  window.dispatchEvent(new Event(AUTH_EVENT))
  return structuredClone(DEFAULT_GRANTS)
}

export function readRoleAssignments(): Record<string, Role> {
  try {
    const parsed = JSON.parse(localStorage.getItem(ROLES_KEY) || '{}') as Record<string, string>
    return Object.fromEntries(Object.entries(parsed).map(([email, role]) => [email, normalizeRole(role)]))
  } catch {
    return {}
  }
}

export function saveRoleAssignment(email: string, role: Role) {
  const next = readRoleAssignments()
  next[email.trim().toLowerCase()] = role
  localStorage.setItem(ROLES_KEY, JSON.stringify(next))
  window.dispatchEvent(new Event(AUTH_EVENT))
}

export function roleForEmail(email: string): Role {
  if (isOwnerEmail(email)) return 'admin'
  return readRoleAssignments()[email.trim().toLowerCase()] ?? 'user'
}

function env(key: string): string {
  // Vite só injeta variáveis em acessos estáticos a import.meta.env.
  const e = (import.meta as unknown as {
    env: {
      VITE_GOOGLE_CLIENT_ID?: string
      VITE_GOOGLE_REDIRECT_URI?: string
      VITE_OLLAMA_URL?: string
      VITE_OLLAMA_MODEL?: string
    }
  }).env
  if (key === 'VITE_GOOGLE_CLIENT_ID') return e?.VITE_GOOGLE_CLIENT_ID ?? ''
  if (key === 'VITE_GOOGLE_REDIRECT_URI') return e?.VITE_GOOGLE_REDIRECT_URI ?? ''
  if (key === 'VITE_OLLAMA_URL') return e?.VITE_OLLAMA_URL ?? ''
  if (key === 'VITE_OLLAMA_MODEL') return e?.VITE_OLLAMA_MODEL ?? ''
  return ''
}

export function isGoogleLoginConfigured(): boolean {
  return env('VITE_GOOGLE_CLIENT_ID').trim().length > 0
}

/**
 * O Google Identity Services só aceita o login nas origens JavaScript
 * registradas no Google Cloud; fora delas, o Google mostra
 * "Erro 400: origin_mismatch". Antes de abrir o popup, confirmamos
 * se a origem atual é uma das registradas (localhost, site oficial
 * ou a origem configurada em VITE_GOOGLE_REDIRECT_URI).
 */
export function isGoogleLoginOriginAllowed(origin: string): boolean {
  try {
    const url = new URL(origin)
    const host = url.hostname
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === 'mrq-cifras.pages.dev') return true
    const configured = env('VITE_GOOGLE_REDIRECT_URI').trim()
    if (configured) return new URL(configured).origin === url.origin
    return false
  } catch {
    return false
  }
}

function redirectUri(): string {
  const origin = window.location.origin
  const configured = env('VITE_GOOGLE_REDIRECT_URI').trim()
  if (configured && configured.startsWith(origin)) return configured
  return `${origin}/`
}

async function pkce() {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  const verifier = base64url(bytes)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return { verifier, challenge: base64url(digest) }
}

function base64url(input: ArrayBuffer | Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input)
    : input instanceof Uint8Array ? input : new Uint8Array(input)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function jwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const normalized = part.replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(decodeURIComponent(escape(atob(normalized)))) as Record<string, unknown>
  } catch {
    return null
  }
}

export function buildGoogleAuthUrl(clientId: string, challenge: string, redirect: string, state: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'consent',
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

type GisTokenResponse = { access_token?: string; expires_in?: number; error?: string; error_description?: string }
type GisTokenClient = { requestAccessToken: (config?: { prompt?: string }) => void }
type Gis = {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string
        scope: string
        callback: (response: GisTokenResponse) => void
        error_callback?: (error: { type?: string }) => void
      }) => GisTokenClient
    }
  }
}

function gis(): Gis | undefined {
  return (window as unknown as { google?: Gis }).google
}

/** Google Identity Services: troca o código dentro do próprio Google, sem secret no front. */
function loadGoogleIdentity(): Promise<void> {
  if (gis()?.accounts?.oauth2?.initTokenClient) return Promise.resolve()
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>('script[data-mrq-gis]')
    if (!script) {
      script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.dataset.mrqGis = '1'
      document.head.appendChild(script)
    }
    const loaded = script
    loaded.addEventListener('load', () => {
      if (gis()?.accounts?.oauth2?.initTokenClient) resolve()
      else reject(new Error('O login do Google não carregou. Tente de novo.'))
    })
    loaded.addEventListener('error', () => reject(new Error('Não foi possível carregar o login do Google.')))
  })
}

/** Aplica o token do Google: sessão do app (quem é o usuário neste dispositivo). */
export async function applyGoogleToken(accessToken: string, remember: boolean, expiresIn = 3600): Promise<AuthSession> {
  const info = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).then((r) => r.json()).catch(() => null) as GoogleUserInfo | null
  const profile = googleProfileFields(info)
  const email = profile.email
  if (!email) throw new Error('O Google não devolveu um e-mail nesta conta.')
  saveSession({
    ...profile,
    name: profile.name || email.split('@')[0],
    role: roleForEmail(email), remember, signedInAt: new Date().toISOString(), provider: 'google',
  })
  return getSession()!
}

export async function signInWithGoogle(remember: boolean): Promise<void> {
  if (isNativeApp()) throw new Error(NATIVE_LOGIN_HINT)
  if (!isGoogleLoginOriginAllowed(window.location.origin)) {
    throw new Error(`O Google não permite o login neste endereço (${window.location.origin}): a origem não está registrada no Google Cloud (erro origin_mismatch). Abra ${SITE_URL} para entrar com o Google, ou use "Entrar neste dispositivo".`)
  }
  const clientId = env('VITE_GOOGLE_CLIENT_ID').trim()
  if (!clientId) throw new Error('Login do Google não configurado. Defina VITE_GOOGLE_CLIENT_ID em .env.local.')
  await loadGoogleIdentity()
  return new Promise<void>((resolve, reject) => {
    let settled = false
    const finish = (error?: Error) => {
      if (settled) return
      settled = true
      if (error) reject(error)
      else resolve()
    }
    const client = gis()!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: async (response) => {
        try {
          if (!response?.access_token) {
            throw new Error(response?.error_description || response?.error || 'O Google não retornou um token de acesso.')
          }
          await applyGoogleToken(response.access_token, remember, response.expires_in)
          finish()
        } catch (error) {
          finish(error instanceof Error ? error : new Error('Não foi possível entrar.'))
        }
      },
      error_callback: (error) => finish(new Error(
        error?.type === 'user_closed_popup' ? 'Login cancelado.' : 'Não foi possível abrir o login com o Google.',
      )),
    })
    client.requestAccessToken({ prompt: 'consent' })
  })
}

export function isAuthCallback(): boolean {
  return new URLSearchParams(window.location.search).has('code')
}

/** Troca o código do Google por perfil. Chamado no boot, antes do primeiro render. */
export async function handleAuthCallback(): Promise<AuthSession | null> {
  if (!isAuthCallback()) return null
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code') || ''
  const state = params.get('state') || ''
  const expected = sessionStorage.getItem(STATE_KEY) || ''
  if (!code) throw new Error('Código de autorização ausente.')
  if (expected && state !== expected) throw new Error('Autorização inválida (state não confere). Tente entrar de novo.')
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env('VITE_GOOGLE_CLIENT_ID').trim(),
      code_verifier: sessionStorage.getItem(VERIFIER_KEY) || '',
      grant_type: 'authorization_code',
      redirect_uri: redirectUri(),
    }).toString(),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Não foi possível completar o login com o Google (${response.status}). ${detail.slice(0, 400)}`)
  }
  const payload = await response.json() as { access_token?: string; id_token?: string; expires_in?: number; refresh_token?: string }
  let profile = googleProfileFields(jwtPayload(payload.id_token || '') as unknown as GoogleUserInfo | null)
  if ((!profile.email || !profile.name || !profile.picture) && payload.access_token) {
    const info = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${payload.access_token}` },
    }).then((r) => r.json()).catch(() => null) as GoogleUserInfo | null
    const fromGoogle = googleProfileFields(info)
    profile = Object.fromEntries(Object.entries(fromGoogle).map(([key, value]) => [key, (profile as Record<string, unknown>)[key] || value])) as typeof profile
  }
  if (!profile.email) throw new Error('O Google não devolveu um e-mail nesta conta.')
  const remember = sessionStorage.getItem(REMEMBER_KEY) !== '0'
  const session: AuthSession = {
    ...profile,
    name: profile.name || profile.email.split('@')[0],
    role: roleForEmail(profile.email), remember, signedInAt: new Date().toISOString(), provider: 'google',
  }
  saveSession(session)
  ;[VERIFIER_KEY, STATE_KEY, REMEMBER_KEY].forEach((k) => sessionStorage.removeItem(k))
  const url = new URL(window.location.href)
  url.searchParams.delete('code')
  url.searchParams.delete('state')
  url.searchParams.delete('scope')
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
  return session
}
