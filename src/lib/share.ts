// Link de compartilhamento autocontido: o repertório viaja dentro da URL, sem servidor.
// Quem recebe o link lê apenas aquele repertório, sem cadastro e sem acesso ao resto do acervo.
import type { DB, Repertoire } from './types'

export type SharedSong = {
  t: string // título
  a: string // artista
  k: string // tom
  b?: number // bpm
  p: number // transpose
  c: string // cifra
  n: string // observação
  u?: string // vídeo
  y?: string // tom que soa
}

export type SharedRepertoire = {
  n: string // nome
  d: string // descrição
  e: string // data do evento
  l: string // local
  r: string // líder
  c: string // categoria
  s: SharedSong[]
}

export const MAX_SHARE_URL = 8000

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input)
  let binary = ''
  bytes.forEach((b) => { binary += String.fromCharCode(b) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(token: string): string {
  const base64 = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4)
  const binary = atob(base64)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function encodeShare(rep: Repertoire, db: DB): string {
  const payload: SharedRepertoire = {
    n: rep.name, d: rep.description, e: rep.eventDate, l: rep.location, r: rep.leader, c: rep.category,
    s: rep.songs.map((item) => {
      const song = db.songs.find((s) => s.id === item.songId)
      return {
        t: song?.title || 'Música removida', a: song?.artist || '', k: song?.key || 'C', b: song?.bpm,
        p: item.transpose, c: song?.content || '', n: item.notes || '', u: song?.youtubeUrl, y: song?.key,
      }
    }),
  }
  return toBase64Url(JSON.stringify(payload))
}

export function decodeShare(token: string | null): SharedRepertoire | null {
  if (!token || token.length > MAX_SHARE_URL * 2) return null
  try {
    const value = JSON.parse(fromBase64Url(token)) as SharedRepertoire
    if (!value || typeof value.n !== 'string' || !Array.isArray(value.s)) return null
    if (value.s.length > 200) return null
    return value
  } catch { return null }
}

/** URL absoluta que funciona na web (BrowserRouter) e no Electron (HashRouter em file://). */
export function shareUrl(rep: Repertoire, db: DB): string {
  const token = encodeShare(rep, db)
  const suffix = `shared?d=${token}`
  const base = window.location.protocol === 'file:'
    ? `${window.location.href.split('#')[0]}#/${suffix}`
    : `${window.location.origin}/${suffix}`
  if (base.length > MAX_SHARE_URL) throw new Error('Este repertório é grande demais para um link; exporte o JSON e envie o arquivo.')
  return base
}
