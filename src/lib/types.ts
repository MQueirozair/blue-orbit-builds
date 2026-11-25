export type SongStatus = 'draft' | 'ready' | 'archived'

export type Song = {
  id: string
  title: string
  artist: string
  key: string
  genre: string
  type: 'normal' | 'medley'
  status: SongStatus
  bpm?: number
  timeSignature: string
  youtubeUrl?: string
  content: string
  playCount: number
  lastUsedAt?: string
  createdAt: string
  updatedAt: string
  deletedAt?: string
}

export type RepertoireSong = { songId: string; transpose: number; notes: string }

export type Repertoire = {
  id: string
  name: string
  description: string
  eventDate: string
  location: string
  leader: string
  category: string
  isPublic: boolean
  groupId?: string
  tags: string[]
  songs: RepertoireSong[]
  createdAt: string
  updatedAt: string
  deletedAt?: string
}

export type Group = {
  id: string
  name: string
  status: string
  members: number
  description: string
  updatedAt?: string
  deletedAt?: string
}

export type Note = { id: string; songId: string; userId: string; body: string; updatedAt?: string; deletedAt?: string }

export type EntityName = 'songs' | 'repertoires' | 'groups' | 'notes' | 'comments' | 'user'
export type SyncOp = { id: string; entity: EntityName; recordId: string; kind: 'upsert' | 'delete'; at: string }
export type SyncMeta = { lastMasterUpdatedAt?: string; revisionId?: string; extraTables?: Record<string, unknown[]> }
export type Comment = { id: string; songId: string; author: string; body: string; createdAt: string; updatedAt?: string; deletedAt?: string }

export type UserProfile = {
  name: string
  email: string
  role: string
  phone?: string
  city?: string
  church?: string
  instrument?: string
  occupation?: string
  experience?: string
  bio?: string
}

export type DB = {
  songs: Song[]
  repertoires: Repertoire[]
  groups: Group[]
  notes: Note[]
  comments: Comment[]
  zoomLocked: boolean
  user: UserProfile
  pending: SyncOp[]
  sync: SyncMeta
}

export const uid = () => Math.random().toString(36).slice(2, 10)
