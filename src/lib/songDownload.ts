// Cifras salvas no dispositivo para uso sem conexão.
const KEY = 'mrqcifras.downloads'

export type DownloadedSong = { title: string; content: string; savedAt: string }

function readAll(): Record<string, DownloadedSong> {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

export function isSongDownloaded(id: string): boolean {
  return Boolean(id && readAll()[id])
}

export function downloadSong(song: { id: string; title: string; content: string }): boolean {
  if (!song.id) return false
  const all = readAll()
  all[song.id] = { title: song.title, content: song.content, savedAt: new Date().toISOString() }
  localStorage.setItem(KEY, JSON.stringify(all))
  return true
}

export function removeDownload(id: string): void {
  const all = readAll()
  if (!(id in all)) return
  delete all[id]
  localStorage.setItem(KEY, JSON.stringify(all))
}
