export type DriveSession = { accessToken: string; expiresAt: number }

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'

const SESSION_KEY = 'mrqcifras.drive.session'
const VERIFIER_KEY = 'mrqcifras.drive.verifier'
const STATE_KEY = 'mrqcifras.drive.state'

function base64url(bytes: ArrayBuffer | Uint8Array): string {
  const source = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let binary = ''
  for (const byte of source) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function buildAuthorizeUrl(
  clientId: string,
  challenge: string,
  redirectUri: string,
  state = 'state',
): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: DRIVE_SCOPE,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    access_type: 'online',
    prompt: 'consent',
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

function clientId(): string {
  const env = import.meta.env as Record<string, string | undefined> | undefined
  return env?.VITE_GOOGLE_CLIENT_ID ?? ''
}

function redirectUri(): string {
  const env = import.meta.env as Record<string, string | undefined> | undefined
  return env?.VITE_GOOGLE_REDIRECT_URI ?? `${window.location.origin}${window.location.pathname}`
}

async function pkce(): Promise<{ verifier: string; challenge: string }> {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  const verifier = base64url(bytes)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return { verifier, challenge: base64url(digest) }
}

export function isCallback(): boolean {
  return new URLSearchParams(window.location.search).has('code')
}

export async function authorize(): Promise<DriveSession> {
  if (isCallback()) {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code') ?? ''
    const verifier = sessionStorage.getItem(VERIFIER_KEY) ?? ''
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId(),
        code_verifier: verifier,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri(),
      }).toString(),
    })
    if (!response.ok) throw new Error('falha ao autorizar Drive')
    const payload = (await response.json()) as { access_token: string; expires_in: number }
    const session: DriveSession = {
      accessToken: payload.access_token,
      expiresAt: Date.now() + payload.expires_in * 1000,
    }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    sessionStorage.removeItem(VERIFIER_KEY)
    sessionStorage.removeItem(STATE_KEY)
    window.history.replaceState({}, '', window.location.pathname)
    return session
  }

  const { verifier, challenge } = await pkce()
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)))
  sessionStorage.setItem(VERIFIER_KEY, verifier)
  sessionStorage.setItem(STATE_KEY, state)
  window.location.assign(buildAuthorizeUrl(clientId(), challenge, redirectUri(), state))
  return new Promise<DriveSession>(() => {})
}

export async function restoreSession(): Promise<DriveSession | null> {
  const raw = sessionStorage.getItem(SESSION_KEY)
  if (!raw) return null
  try {
    const session = JSON.parse(raw) as DriveSession
    return session.expiresAt > Date.now() ? session : null
  } catch {
    return null
  }
}

export async function signOut(): Promise<void> {
  const session = await restoreSession()
  if (session) {
    await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: session.accessToken }).toString(),
    }).catch(() => {})
  }
  sessionStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(VERIFIER_KEY)
  sessionStorage.removeItem(STATE_KEY)
}
