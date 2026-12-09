import { isoFromEpoch } from './import-mapper.mjs'

const FALLBACK_AT = '2026-11-26T00:00:00.000Z'

function text(value, fallback = '') {
  return value == null || value === '' ? fallback : String(value)
}

function intOrUndefined(value) {
  if (value == null || value === '') return undefined
  const number = Number(value)
  return Number.isFinite(number) ? Math.trunc(number) : undefined
}

/** Converte uma música do backup do Base44 para o tipo `Song` usado pela store local. */
export function mapLocalSong(raw) {
  return {
    id: String(raw?.id ?? ''),
    title: text(raw?.title),
    artist: text(raw?.artist),
    key: text(raw?.key, 'C'),
    genre: text(raw?.genre),
    type: String(raw?.type ?? '').toLowerCase() === 'medley' ? 'medley' : 'normal',
    status: 'ready',
    bpm: intOrUndefined(raw?.bpm),
    timeSignature: text(raw?.meter, '4/4'),
    youtubeUrl: raw?.youtube == null || raw.youtube === '' ? undefined : String(raw.youtube),
    content: text(raw?.content),
    playCount: 0,
    createdAt: isoFromEpoch(raw?.createdAt) ?? FALLBACK_AT,
    updatedAt: isoFromEpoch(raw?.updatedAt) ?? FALLBACK_AT,
  }
}

/** Monta um `DB` completo e aceito por `store.importJson()`. */
export function buildLocalDb(snapshot) {
  const entries = Object.values(snapshot?.songs ?? {})
  if (!entries.length) throw new Error('Backup sem músicas para importar')
  return {
    songs: entries.map(mapLocalSong),
    repertoires: [],
    groups: [],
    notes: [],
    comments: [],
    zoomLocked: true,
    user: { name: 'Músico', email: 'musico@mrqcifras.local', role: 'user' },
    pending: [],
    sync: {},
  }
}
