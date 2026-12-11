import { useSyncExternalStore } from 'react'
import type { DB, Song, Repertoire, Note, Comment, Group, ChurchEvent } from './types'
import { uid } from './types'
import { groupRoster, isGroupMember, norm, pendingInvite, pendingRequest } from './groupAccess'
import type { Repository, SyncOp, EntityName } from './db'

const KEY = 'mrqcifras.v1'
const ERROR_KEY = 'mrqcifras.storageError'
export const STORAGE_LIMIT_BYTES = 10 * 1024 * 1024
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
  return { songs, repertoires: reps, groups, notes: [], comments: [], churchEvents: [], zoomLocked: true, user: { name: 'Músico', email: 'musico@mrqcifras.local', role: 'user' }, pending: [], sync: {} }
}

function migrate(parsed: DB): DB {
  return {
    ...parsed,
    songs: parsed.songs.map((s) => ({ ...s, status: s.status || 'ready' })),
    notes: parsed.notes.map((n) => ({ ...n, id: n.id || uid() })),
    churchEvents: Array.isArray(parsed.churchEvents) ? parsed.churchEvents : [],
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

/** Grava com limite de 10 MB e rollback: se falhar, o estado anterior volta intacto. */
function commit(next: DB): boolean {
  const previous = state
  const bytes = new TextEncoder().encode(JSON.stringify(next)).length
  if (bytes > STORAGE_LIMIT_BYTES) {
    setStorageError(`Limite de 10 MB excedido (${(bytes / 1024 / 1024).toFixed(1)} MB). A alteração foi desfeita — exporte um backup antes de continuar.`)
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

const respondToInvite = (id: string, email: string, accept: boolean) => mutate((d) => {
  const group = d.groups.find((g) => g.id === id)
  if (!group) return
  const who = email.trim().toLowerCase()
  group.invites = (group.invites || []).filter((invite) => invite.email !== who)
  if (accept) {
    group.memberEmails ??= []
    if (!group.memberEmails.some((item) => item.toLowerCase() === who)) group.memberEmails.push(who)
    group.members = groupRoster(group).length
  }
  group.updatedAt = now()
}, [op('groups', id)])

export const store = {
  get: () => state,
  subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn) },
  getStorageError: () => storageError,
  subscribeStorage(fn: () => void) { storageListeners.add(fn); return () => storageListeners.delete(fn) },
  usedBytes: () => new TextEncoder().encode(JSON.stringify(state)).length,
  toggleZoom() { mutate((d) => { d.zoomLocked = !d.zoomLocked }) },
  updateUser(input: Partial<DB['user']>) { mutate((d) => { Object.assign(d.user, input, { updatedAt: now() }) }, [op('user', 'profile')]) },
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
  updateGroup(id: string, input: Partial<Pick<Group, 'name' | 'photo' | 'description' | 'members' | 'status' | 'ownerEmail' | 'joinPolicy'>>) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      Object.assign(group, input, { updatedAt: now() })
    }, [op('groups', id)])
  },
  sendGroupInvite(id: string, email: string, invitedBy = '') {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const who = email.trim().toLowerCase()
      if (!group || !who || pendingInvite(group, who) || groupRoster(group).includes(who)) return
      group.invites ??= []
      group.invites.push({ email: who, invitedBy, createdAt: now() })
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  respondGroupInvite(id: string, email: string, accept: boolean) {
    return respondToInvite(id, email, accept)
  },
  acceptGroupInvite(id: string, email: string) {
    return respondToInvite(id, email, true)
  },
  declineGroupInvite(id: string, email: string) {
    return respondToInvite(id, email, false)
  },
  requestGroupJoin(id: string, email: string, name: string, message = '') {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const who = email.trim().toLowerCase()
      if (!group || !who || pendingRequest(group, who) || groupRoster(group).includes(who)) return
      group.requests ??= []
      group.requests.push({ email: who, name, message, createdAt: now() })
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  reviewGroupRequest(id: string, email: string, approve: boolean) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      const who = email.trim().toLowerCase()
      group.requests = (group.requests || []).filter((request) => request.email !== who)
      if (approve) {
        group.memberEmails ??= []
        if (!group.memberEmails.some((item) => item.toLowerCase() === who)) group.memberEmails.push(who)
        group.members = groupRoster(group).length
      }
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  removeGroupMember(id: string, email: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      const who = email.trim().toLowerCase()
      if (who === String(group.ownerEmail || '').toLowerCase()) return
      group.memberEmails = (group.memberEmails || []).filter((item) => item.toLowerCase() !== who)
      group.events = (group.events || []).map((event) => ({
        ...event,
        invitedEmails: event.invitedEmails.filter((item) => item.toLowerCase() !== who),
      }))
      group.members = groupRoster(group).length
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  addGroupEvent(id: string, input: { title: string; date: string; time: string; location: string; notes?: string; roles?: string[] }) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group || !input.title.trim()) return
      group.events ??= []
      group.events.unshift({
        id: uid(), title: input.title.trim(), date: input.date, time: input.time,
        location: input.location, notes: input.notes,
        invitedEmails: groupRoster(group), confirmedEmails: [], createdAt: now(),
        roles: input.roles && input.roles.length >= 2 ? [...new Set(input.roles)] : undefined,
        rsvpRoles: {},
      })
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  toggleEventRsvp(id: string, eventId: string, email: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      const event = group.events?.find((item) => item.id === eventId)
      if (!event) return
      const who = email.trim().toLowerCase()
      if (!groupRoster(group).includes(who)) return
      event.confirmedEmails = event.confirmedEmails.includes(who)
        ? event.confirmedEmails.filter((item) => item !== who)
        : [...event.confirmedEmails, who]
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  /** Instrumentos/voz/coral de um ensaio: pelo menos duas opções. */
  setEventRoles(id: string, eventId: string, roles: string[]) {
    if (roles.length < 2) return false
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const event = group?.events?.find((item) => item.id === eventId)
      if (!group || !event) return
      event.roles = [...new Set(roles.map((role) => role.trim()).filter(Boolean))]
      if (event.roles.length < 2) return
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  toggleEventRole(id: string, eventId: string, email: string, role: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const event = group?.events?.find((item) => item.id === eventId)
      if (!group || !event) return
      const who = norm(email)
      if (!event.confirmedEmails.includes(who)) return
      event.rsvpRoles ??= {}
      const chosen = new Set(event.rsvpRoles[who] || [])
      if (chosen.has(role)) chosen.delete(role)
      else chosen.add(role)
      event.rsvpRoles[who] = [...chosen]
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  cancelGroupEvent(id: string, eventId: string, reason = '') {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const event = group?.events?.find((item) => item.id === eventId)
      if (!group || !event) return
      event.canceled = true
      event.canceledAt = now()
      event.cancellationReason = reason.trim()
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  addVenue(id: string, name: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const value = name.trim()
      if (!group || !value) return
      group.venues ??= []
      if (!group.venues.some((item) => norm(item) === norm(value))) group.venues.push(value)
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  removeVenue(id: string, name: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      group.venues = (group.venues || []).filter((item) => norm(item) !== norm(name))
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  addAnnouncement(id: string, text: string, author = '') {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const value = text.trim()
      if (!group || !value) return
      group.announcements ??= []
      group.announcements.unshift({ id: uid(), text: value, author, createdAt: now() })
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  removeAnnouncement(id: string, announcementId: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      group.announcements = (group.announcements || []).filter((item) => item.id !== announcementId)
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  toggleChecklistItem(id: string, label: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const value = label.trim()
      if (!group || !value) return
      group.checklist ??= []
      const item = group.checklist.find((entry) => norm(entry.label) === norm(value))
      if (item) item.done = !item.done
      else group.checklist.push({ label: value, done: true })
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  toggleSharedSong(id: string, songId: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      group.sharedSongIds ??= []
      group.sharedSongIds = group.sharedSongIds.includes(songId)
        ? group.sharedSongIds.filter((item) => item !== songId)
        : [...group.sharedSongIds, songId]
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  /** Repertório usado no dia do ensaio — visível só para membros do grupo. */
  setEventRepertoire(id: string, eventId: string, repertoireId: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const event = group?.events?.find((item) => item.id === eventId)
      const list = d.repertoires.find((r) => r.id === repertoireId)
      if (!group || !event || !list || list.groupId !== id) return
      event.repertoireId = repertoireId
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  setEventRecurrence(id: string, eventId: string, recurrence: 'none' | 'weekly' | 'biweekly') {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const event = group?.events?.find((item) => item.id === eventId)
      if (!group || !event) return
      event.recurrence = recurrence
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  checkInEvent(id: string, eventId: string, email: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const event = group?.events?.find((item) => item.id === eventId)
      const who = norm(email)
      if (!group || !event || !isGroupMember(group, who)) return
      event.checkedInEmails ??= []
      if (!event.checkedInEmails.some((item) => norm(item) === who)) event.checkedInEmails.push(who)
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  completeEvent(id: string, eventId: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const event = group?.events?.find((item) => item.id === eventId)
      if (!group || !event) return
      event.completed = true
      event.completedAt = now()
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  /** Distribui as funções cadastradas entre quem confirmou presença. */
  rotateEventRoles(id: string, eventId: string) {
    const group = state.groups.find((g) => g.id === id)
    const event = group?.events?.find((item) => item.id === eventId)
    const roles = event?.roles || []
    const people = event?.confirmedEmails || []
    if (!group || !event || roles.length < 2 || people.length === 0) return false
    return mutate((d) => {
      const targetGroup = d.groups.find((g) => g.id === id)
      const target = targetGroup?.events?.find((item) => item.id === eventId)
      if (!targetGroup || !target) return
      target.rsvpRoles ??= {}
      people.forEach((person, index) => {
        target.rsvpRoles![norm(person)] = [roles[index % roles.length], roles[(index + 1) % roles.length]]
      })
      targetGroup.updatedAt = now()
    }, [op('groups', id)])
  },
  pinAnnouncement(id: string, announcementId: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      group.announcements = (group.announcements || []).map((item) => ({ ...item, pinned: item.id === announcementId ? !item.pinned : false }))
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  addGroupLink(id: string, title: string, url: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const label = title.trim()
      const value = url.trim()
      if (!group || !label || !value) return
      group.links ??= []
      group.links.unshift({ id: uid(), title: label, url: value, createdAt: now() })
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  removeGroupLink(id: string, linkId: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      group.links = (group.links || []).filter((item) => item.id !== linkId)
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  addGroupGoal(id: string, label: string, target: number) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const value = label.trim()
      if (!group || !value || target < 1) return
      group.goals ??= []
      group.goals.unshift({ id: uid(), label: value, target, progress: 0, createdAt: now() })
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  incrementGroupGoal(id: string, goalId: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const goal = group?.goals?.find((item) => item.id === goalId)
      if (!group || !goal || goal.progress >= goal.target) return
      goal.progress += 1
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  addGroupNote(id: string, title: string, body: string, author = '') {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const label = title.trim()
      if (!group || !label) return
      group.notes ??= []
      group.notes.unshift({ id: uid(), title: label, body: body.trim(), author, createdAt: now() })
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  removeGroupNote(id: string, noteId: string) {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      if (!group) return
      group.notes = (group.notes || []).filter((item) => item.id !== noteId)
      group.updatedAt = now()
    }, [op('groups', id)])
  },
  assignChecklistItem(id: string, label: string, email: string, dueDate = '') {
    return mutate((d) => {
      const group = d.groups.find((g) => g.id === id)
      const item = group?.checklist?.find((entry) => norm(entry.label) === norm(label))
      if (!group || !item || !isGroupMember(group, email)) return
      item.assignee = norm(email)
      item.dueDate = dueDate.trim()
      group.updatedAt = now()
    }, [op('groups', id)])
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
  /** Eventos da igreja: calendário local com sincronização pelo mestre. */
  addChurchEvent(input: Omit<ChurchEvent, 'id' | 'createdAt'> & { id?: string }) {
    const event: ChurchEvent = { ...input, id: input.id || uid(), createdAt: now(), updatedAt: now(), confirmedEmails: input.confirmedEmails ?? [] }
    return mutate((d) => { d.churchEvents.push(event) }, [op('churchEvents', event.id)]) ? event : null
  },
  updateChurchEvent(id: string, input: Partial<ChurchEvent>) {
    return mutate((d) => {
      const event = d.churchEvents.find((e) => e.id === id)
      if (event) Object.assign(event, input, { updatedAt: now() })
    }, [op('churchEvents', id)])
  },
  deleteChurchEvent(id: string) {
    return mutate((d) => { d.churchEvents = d.churchEvents.filter((e) => e.id !== id) }, [op('churchEvents', id)])
  },
  toggleChurchEventRsvp(id: string, email: string) {
    const key = norm(email)
    return mutate((d) => {
      const event = d.churchEvents.find((e) => e.id === id)
      if (!event) return
      const confirmed = event.confirmedEmails ?? []
      event.confirmedEmails = confirmed.some((e) => norm(e) === key)
        ? confirmed.filter((e) => norm(e) !== key)
        : [...confirmed, email]
      event.updatedAt = now()
    }, [op('churchEvents', id)])
  },
  cancelChurchEvent(id: string, reason = '') {
    return mutate((d) => {
      const event = d.churchEvents.find((e) => e.id === id)
      if (event) Object.assign(event, { canceled: true, canceledAt: now(), cancellationReason: reason, updatedAt: now() })
    }, [op('churchEvents', id)])
  },
  exportJson() { return JSON.stringify(state, null, 2) },
  importJson(raw: string) {
    const parsed = JSON.parse(raw) as DB
    if (!Array.isArray(parsed.songs) || !Array.isArray(parsed.repertoires)) throw new Error('Arquivo inválido')
    if (!commit(migrate(parsed))) throw new Error('Arquivo maior que o limite de 10 MB')
  },
  reset() { commit(seed()) },
  pendingOps(): SyncOp[] { return structuredClone(state.pending) },
  clearPending() { commit({ ...structuredClone(state), pending: [] }) },
  /** Troca o estado por um snapshot já mesclado, preservando a fila de sincronização. */
  applySnapshot(next: DB) { return commit({ ...migrate(structuredClone(next)), pending: structuredClone(state.pending) }) },
  applyRemote(remote: DB) {
    const pending = state.pending
    commit({ ...migrate(structuredClone(remote)), pending })
  },
  /** Aplica uma mutação arbitrária sobre o rascunho do estado e grava. */
  patch(fn: (draft: DB) => void) {
    return patch(fn)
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
