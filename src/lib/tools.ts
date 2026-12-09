import { ALL_KEYS, keyToIndex } from './keyNames'
import type { Song } from './types'

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const MINOR = [0, 2, 3, 5, 7, 8, 10]
const QUALITY_MAJOR = ['', 'm', 'm', '', '', 'm', 'dim']
const QUALITY_MINOR = ['m', 'dim', '', 'm', 'm', '', '']

export type Progression = { name: string; chords: string[] }
export type Mood = 'suave' | 'alegre' | 'triste' | 'solene' | 'energico'

function noteName(index: number, flat: boolean): string {
  return ALL_KEYS[((index % 12) + 12) % 12].split('/')[flat ? 1 : 0]
}

/** Progressões calculadas localmente: nenhuma chamada de rede nem chave de API. */
export function suggestProgressions(key: string, mood: Mood): Progression[] {
  const minor = /m$/i.test(key)
  const flat = /b/i.test(key)
  const root = key.replace(/m$/i, '').trim()
  const scale = minor ? MINOR : MAJOR
  const degrees: Record<Mood, [number[], string][]> = {
    alegre: [[[0, 4, 5, 3], 'I–V–vi–IV'], [[5, 3, 0, 4], 'vi–IV–I–V']],
    energico: [[[0, 4, 5, 3], 'I–V–vi–IV'], [[0, 3, 4, 0], 'I–IV–V–I']],
    suave: [[[0, 5, 3, 4], 'I–vi–IV–V'], [[0, 3, 5, 4], 'I–IV–vi–V']],
    triste: [[[0, 5, 2, 6], 'i–VI–III–VII'], [[0, 3, 4, 0], 'i–iv–v–i']],
    solene: [[[0, 5, 2, 6], 'i–VI–III–VII'], [[0, 6, 3, 4], 'i–VII–iv–v']],
  }
  const qualities = minor ? QUALITY_MINOR : QUALITY_MAJOR
  return (degrees[mood] ?? degrees.suave).map(([steps, name]) => ({
    name,
    chords: steps.map((degree) => noteName(keyToIndex(root) + scale[degree], flat) + qualities[degree]),
  }))
}

export function searchCatalog(songs: Song[], query: string, limit = 20): Song[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return []
  return songs.filter((song) => {
    const haystack = `${song.title} ${song.artist} ${song.content}`.toLowerCase()
    return terms.every((term) => haystack.includes(term))
  }).slice(0, limit)
}

/** Limpeza simples de letra: remove espaços finais e excesso de linhas em branco. */
export function cleanLyrics(content: string): string {
  return content.split('\n').map((line) => line.replace(/[ \t]+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '')
}

/** Converte texto colado em uma cifra local (com uma linha de acordes opcional). */
export function parsePastedSong(title: string, artist: string, raw: string, key = 'C'): Omit<Song, 'id' | 'createdAt' | 'updatedAt' | 'playCount'> | null {
  if (!title.trim() || !raw.trim()) return null
  return {
    title: title.trim(), artist: artist.trim(), key, genre: '', type: 'normal', status: 'ready',
    timeSignature: '4/4', content: cleanLyrics(raw),
  }
}
