import { useSyncExternalStore } from 'react'
import type { DB, Song, Repertoire, Note, Comment, Group } from './types'
import { uid } from './types'
import type { Repository, SyncOp, EntityName } from './db'

const KEY = 'mrqcifras.v1'
const ERROR_KEY = 'mrqcifras.storageError'
export const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024
const now = () => new Date().toISOString()

function seed(): DB {
  const s = (title: string, artist: string, key: string, genre: string, bpm: number, content: string): Song => ({
    id: uid(), title, artist, key, genre, type: 'normal', status: 'ready', bpm, timeSignature: '4/4',
    content, playCount: 0, createdAt: now(), updatedAt: now(),
  })
  const songs: Song[] = [
    s('Caminho de Luz', 'Comunidade Aurora', 'G', 'Louvor', 92,
      '[Intro]\n  G     D/F#   Em    C\n\n[Verso 1]\n  G        D        Em     C\n  Canta o dia, clareia o meu caminho\n  G        D        C\n  Leva comigo a paz que não se esconde\n\n[Refrão]\n     C      G      D      Em\n  Segue a luz, segue a luz\n     C      G      D      G\n  Segue a luz que nunca se apaga'),
    s('Manhã Serena', 'Grupo Horizonte', 'D', 'Louvor', 78,
      '[Intro]\n  D   A/C#  Bm   G\n\n[Verso 1]\n  D        A        Bm       G\n  A manhã chega calma sobre o vale\n  D        A        G\n  E o silêncio vira canto\n\n[Refrão]\n      G      D      A      Bm\n  Fica um pouco mais, fica um pouco mais\n      G      D      A\n  Fica um pouco mais aqui'),
    s('Rio que Não Seca', 'Vozes do Vale', 'C', 'Louvor', 104,
      '[Verso 1]\n  C     G/B   Am    F\n  Corre o rio entre as pedras\n  C     G     F\n  Leva o nome da esperança\n\n[Refrão]\n     F      C      G      Am\n  É rio que não seca, é fonte que não falta\n     F      C      G\n  É rio que não seca em mim'),
    s('Notas de Esperança', 'Estúdiohorizontal', 'A', 'Instrumental', 120,
      '[Intro]\n  A   E/G#  F#m   D\n\n[Tema]\n  A     E     F#m    D\n  Nota por nota, o coração se acalma\n  A     E     D\n  E a melodia encontra o seu lugar'),
  ]
  const reps: Repertoire[] = [{
    id: uid(), name: 'Ensaio de Sábado', description: 'Setlist de ensaio da equipe',
    eventDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    location: 'Sala de ensaio', leader: 'Marcos', category: 'rehearsal', isPublic: false,
    tags: ['louvor', 'ensaio'], songs: songs.slice(0, 3).map((song, i) => ({ songId: song.id, transpose: 0, notes: '' })),
    createdAt: now(), updatedAt: now(),
  }]
  const groups: Group[] = [
    { id: uid(), name: 'Equipe Amanhecer', status: 'active', members: 12, description: 'Músicos e vocalistas do culto da manhã.' },
    { id: uid(), name: 'Coro Cintilação', status: 'active', members: 9, description: 'Encontros semanais de canto coral.' },
  ]
  return { songs, repertoires: reps, groups, notes: [], comments: [], zoomLocked: true, user: { name: 'Músico', email: 'musico@mrqcifras.local', role: 'user' }, pending: [], sync: {} }
}

function migrate(parsed: DB): DB {
  return {
    ...parsed,
    songs: parsed.songs.map((s) => ({ ...s, status: s.status || 'ready' })),
    notes: parsed.notes.map((n) => ({ ...n, id: n.id || uid() })),
    user: { ...parsed.user, name: parsed.user?.name || 'Músico', email: parsed.user?.email || 'musico@mrqcifras.local', role: parsed.user?.role || 'user' },
    pending: parsed.pending || [],
    sync: parsed.sync || {},
  }
}

let state: DB = (() => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DB
      if (Array.isArray(parsed.songs) && Array.isArray(parsed.repertoires)) return migrate(parsed)
    }
  } catch { /* Electron file:// or private mode */ }
  return seed()
})()

const listeners = new Set<() => void>()
const storageListeners = new Set<() => void>()
let storageError = (() => {
  try { return sessionStorage.getItem(ERROR_KEY) || '' } catch { return '' }
})()

function setStorageError(message: string) {
  storageError = message
  try {
    if (message) sessionStorage.setItem(ERROR_KEY, message)
    else sessionStorage.removeItem(ERROR_KEY)
  } catch { /* sessão indisponível: o aviso ainda aparece nesta renderização */ }
  storageListeners.forEach((fn) => fn())
}

let repository: Repository | null = null
let saveVersion = 0

/** Carrega o snapshot do adaptador de persistência da plataforma. */
export async function initializeRepository(nextRepository: Repository): Promise<void> {
  repository = nextRepository
  const loaded = await repository.load()
  if (loaded && Array.isArray(loaded.songs) && Array.isArray(loaded.repertoires)) {
    state = migrate(loaded)
    listeners.forEach((fn) => fn())
  }
}

function op(entity: EntityName, recordId: string, kind: SyncOp['kind'] = 'upsert'): SyncOp {
  return { id: uid(), entity, recordId, kind, at: now() }
}

/** Grava com limite de 5 MB e rollback: se falhar, o estado anterior volta intacto. */
function commit(next: DB): boolean {
  const previous = state
  const bytes = new TextEncoder().encode(JSON.stringify(next)).length
  if (bytes > STORAGE_LIMIT_BYTES) {
    setStorageError(`Limite de 5 MB excedido (${(bytes / 1024 / 1024).toFixed(1)} MB). A alteração foi desfeita — exporte um backup antes de continuar.`)
    listeners.forEach((fn) => fn())
    return false
  }
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    setStorageError('')
  } catch {
    state = previous
    setStorageError('Não foi possível gravar neste dispositivo (cota cheia). A alteração foi desfeita; exporte um backup.')
    listeners.forEach((fn) => fn())
    return false
  }
  const version = ++saveVersion
  if (repository) {
    void repository.save(next).then((ok) => {
      if (!ok && version === saveVersion) {
        state = previous
        setStorageError('Não foi possível gravar no banco local. A alteração foi desfeita; exporte um backup.')
        listeners.forEach((fn) => fn())
      }
    })
  }
  listeners.forEach((fn) => fn())
  return true
}

const patch = (fn: (draft: DB) => void) => {
  const next = structuredClone(state)
  fn(next)
  return commit(next)
}

const mutate = (fn: (draft: DB) => void, ops: SyncOp[] = []) => patch((draft) => {
  fn(draft)
  draft.pending.push(...ops)
})

export const store = {
  get: () => state,
  subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn) },
  getStorageError: () => storageError,
  subscribeStorage(fn: () => void) { storageListeners.add(fn); return () => storageListeners.delete(fn) },
  usedBytes: () => new TextEncoder().encode(JSON.stringify(state)).length,
  toggleZoom() { mutate((d) => { d.zoomLocked = !d.zoomLocked }) },
  updateUser(input: Partial<DB['user']>) { mutate((d) => { Object.assign(d.user, input) }, [op('user', 'profile')]) },
  addSong(input: Omit<Song, 'id' | 'createdAt' | 'updatedAt' | 'playCount'>) {
    const song: Song = { ...input, id: uid(), playCount: 0, createdAt: now(), updatedAt: now() }
    return mutate((d) => { d.songs.unshift(song) }, [op('songs', song.id)]) ? song : null
  },
  updateSong(id: string, input: Partial<Song>) {
    mutate((d) => { const s = d.songs.find((x) => x.id === id); if (s) Object.assign(s, input, { updatedAt: now() }) }, [op('songs', id)])
  },
  deleteSong(id: string) {
    mutate((d) => {
      d.songs = d.songs.filter((s) => s.id !== id)
      d.repertoires.forEach((r) => { r.songs = r.songs.filter((rs) => rs.songId !== id) })
    }, [op('songs', id, 'delete')])
  },
  registerPlay(id: string) {
    mutate((d) => { const s = d.songs.find((x) => x.id === id); if (s) { s.playCount++; s.lastUsedAt = now() } }, [op('songs', id)])
  },
  addRepertoire(input: Omit<Repertoire, 'id' | 'createdAt' | 'updatedAt'>) {
    const rep: Repertoire = { ...input, id: uid(), createdAt: now(), updatedAt: now() }
    return mutate((d) => { d.repertoires.unshift(rep) }, [op('repertoires', rep.id)]) ? rep : null
  },
  updateRepertoire(id: string, input: Partial<Repertoire>) {
    mutate((d) => { const r = d.repertoires.find((x) => x.id === id); if (r) Object.assign(r, input, { updatedAt: now() }) }, [op('repertoires', id)])
  },
  deleteRepertoire(id: string) { mutate((d) => { d.repertoires = d.repertoires.filter((r) => r.id !== id) }, [op('repertoires', id, 'delete')]) },
  duplicateRepertoire(id: string) {
    const source = state.repertoires.find((r) => r.id === id)
    if (!source) return null
    const copy: Repertoire = {
      ...structuredClone(source), id: uid(), name: `${source.name} (cópia)`, isPublic: false,
      songs: source.songs.map((s) => ({ ...s })), createdAt: now(), updatedAt: now(),
    }
    return mutate((d) => { d.repertoires.unshift(copy) }, [op('repertoires', copy.id)]) ? copy : null
  },
  saveNote(songId: string, body: string) {
    mutate((d) => {
      const n = d.notes.find((x) => x.songId === songId)
      if (n) { n.body = body; d.pending.push(op('notes', n.id)) }
      else { const id = uid(); d.notes.push({ id, songId, userId: d.user.email, body }); d.pending.push(op('notes', id)) }
    })
  },
  addComment(songId: string, body: string) {
    const c: Comment = { id: uid(), songId, author: state.user.name, body, createdAt: now() }
    mutate((d) => { d.comments.unshift(c) }, [op('comments', c.id)])
  },
  addGroup(input: Omit<Group, 'id' | 'updatedAt'>) {
    const group: Group = { ...input, id: uid(), updatedAt: now() }
    return mutate((d) => { d.groups.unshift(group) }, [op('groups', group.id)]) ? group : null
  },
  /** Linhas de tabelas auxiliares (escala, agenda, ensaios): persistem no banco e no mestre. */
  extraRows(table: string): Record<string, unknown>[] {
    const rows = state.sync.extraTables?.[table]
    return Array.isArray(rows) ? rows as Record<string, unknown>[] : []
  },
  addExtraRow(table: string, row: Record<string, unknown>) {
    return mutate((d) => {
      d.sync.extraTables ??= {}
      const rows = d.sync.extraTables[table] ??= []
      rows.push({ ...row, id: row.id || uid(), createdAt: row.createdAt || now(), updatedAt: now() })
    })
  },
  exportJson() { return JSON.stringify(state, null, 2) },
  importJson(raw: string) {
    const parsed = JSON.parse(raw) as DB
    if (!Array.isArray(parsed.songs) || !Array.isArray(parsed.repertoires)) throw new Error('Arquivo inválido')
    if (!commit(migrate(parsed))) throw new Error('Arquivo maior que o limite de 5 MB')
  },
  reset() { commit(seed()) },
  pendingOps(): SyncOp[] { return structuredClone(state.pending) },
  clearPending() { commit({ ...structuredClone(state), pending: [] }) },
  applyRemote(remote: DB) {
    const pending = state.pending
    commit({ ...migrate(structuredClone(remote)), pending })
  },
}

export function useDb() {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

export function useStorageError() {
  return useSyncExternalStore(store.subscribeStorage, store.getStorageError, store.getStorageError)
}

export function fmtDate(value?: string) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(+d)) return '—'
  return d.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}
