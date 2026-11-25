export function isoFromEpoch(value) {
  if (value == null || value === '') return null
  const millis = typeof value === 'number' ? value : Number(value)
  if (Number.isFinite(millis)) {
    const date = new Date(millis)
    return Number.isNaN(date.getTime()) ? null : date.toISOString()
  }
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function optionalText(value) {
  return value == null || value === '' ? null : String(value)
}

function optionalInt(value) {
  if (value == null || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? Math.trunc(number) : null
}

export function mapSong(raw) {
  const type = String(raw?.type || '').toLowerCase() === 'medley' ? 'medley' : 'normal'
  return {
    id: String(raw?.id || ''),
    title: String(raw?.title || ''),
    artist: optionalText(raw?.artist),
    key: optionalText(raw?.key),
    genre: optionalText(raw?.genre),
    type,
    bpm: optionalInt(raw?.bpm),
    time_signature: optionalText(raw?.meter),
    capo: optionalInt(raw?.capo),
    duration: optionalText(raw?.duration),
    level: optionalText(raw?.level),
    youtube_url: optionalText(raw?.youtube),
    content: String(raw?.content || ''),
    created_at: isoFromEpoch(raw?.createdAt),
    updated_at: isoFromEpoch(raw?.updatedAt),
  }
}

export function mapSourceFiles(entries) {
  return Object.entries(entries || {}).map(([path, entry]) => ({
    path,
    content: typeof entry === 'string' ? entry : String(entry?.content ?? ''),
  }))
}
