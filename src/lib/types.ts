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
  capo?: number
  youtubeUrl?: string
  level?: string
  duration?: string
  language?: string
  sourceUrl?: string
  importedAt?: string
  favorite?: boolean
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
  eventTime?: string
  showTime?: boolean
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

export type GroupInvite = { email: string; invitedBy: string; createdAt: string }
export type GroupJoinRequest = { email: string; name: string; message?: string; createdAt: string }
export type GroupEvent = {
  id: string
  title: string
  date: string
  time: string
  location: string
  notes?: string
  invitedEmails: string[]
  confirmedEmails: string[]
  roles?: string[]
  rsvpRoles?: Record<string, string[]>
  canceled?: boolean
  canceledAt?: string
  cancellationReason?: string
  repertoireId?: string
  recurrence?: 'none' | 'weekly' | 'biweekly'
  checkedInEmails?: string[]
  completed?: boolean
  completedAt?: string
  createdAt: string
}

export type GroupAnnouncement = { id: string; text: string; author: string; createdAt: string; pinned?: boolean }
export type GroupChecklistItem = { label: string; done: boolean; assignee?: string; dueDate?: string }
export type GroupLink = { id: string; title: string; url: string; createdAt: string }
export type GroupGoal = { id: string; label: string; target: number; progress: number; createdAt: string }
export type GroupNote = { id: string; title: string; body: string; author: string; createdAt: string }

export type Group = {
  id: string
  name: string
  status: string
  members: number
  description: string
  photo?: string
  ownerEmail?: string
  memberEmails?: string[]
  joinPolicy?: 'invite' | 'request'
  invites?: GroupInvite[]
  requests?: GroupJoinRequest[]
  events?: GroupEvent[]
  venues?: string[]
  announcements?: GroupAnnouncement[]
  checklist?: GroupChecklistItem[]
  sharedSongIds?: string[]
  links?: GroupLink[]
  goals?: GroupGoal[]
  notes?: GroupNote[]
  updatedAt?: string
  deletedAt?: string
}

export type Note = { id: string; songId: string; userId: string; body: string; updatedAt?: string; deletedAt?: string }

export type ChurchEventCategory = 'culto' | 'ensaio' | 'estudo' | 'retiro' | 'conferencia' | 'batismo' | 'jovens' | 'criancas' | 'missoes' | 'outro'

export type ChurchEvent = {
  id: string
  title: string
  date: string
  startTime: string
  endTime?: string
  location: string
  description?: string
  category: ChurchEventCategory
  recurring?: 'none' | 'weekly' | 'monthly'
  confirmedEmails?: string[]
  canceled?: boolean
  canceledAt?: string
  cancellationReason?: string
  createdAt: string
  updatedAt?: string
}

export type EntityName = 'songs' | 'repertoires' | 'groups' | 'notes' | 'comments' | 'churchEvents' | 'user'
export type SyncOp = { id: string; entity: EntityName; recordId: string; kind: 'upsert' | 'delete'; at: string }
export type SyncMeta = { lastMasterUpdatedAt?: string; revisionId?: string; extraTables?: Record<string, unknown[]> }
export type Comment = { id: string; songId: string; author: string; body: string; createdAt: string; updatedAt?: string; deletedAt?: string }

export type UserProfile = {
  name: string
  email: string
  role: string
  phone?: string
  birthDate?: string
  givenName?: string
  familyName?: string
  locale?: string
  emailVerified?: boolean
  googleSub?: string
  city?: string
  church?: string
  instrument?: string
  occupation?: string
  experience?: string
  bio?: string
  photo?: string
  photoRemoved?: boolean
  profileCompletedAt?: string
}

export type DB = {
  songs: Song[]
  repertoires: Repertoire[]
  groups: Group[]
  notes: Note[]
  comments: Comment[]
  churchEvents: ChurchEvent[]
  zoomLocked: boolean
  user: UserProfile
  pending: SyncOp[]
  sync: SyncMeta
}

export const uid = () => Math.random().toString(36).slice(2, 10)
