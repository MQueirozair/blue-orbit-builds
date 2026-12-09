// Estado puro dos trechos de um vídeo do carrossel: validação, storage e consulta por tempo.
export type LoopMode = 'off' | 'repeat' | 'auto'

export type VideoLoop = {
  id: string | number
  start: number
  end: number
  label: string
  sectionKey?: string
}

export type StorageLike = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function loopsStorageKey(videoId: string): string {
  return `video_loops_${videoId}`
}

function validLoop(value: unknown): value is VideoLoop {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<VideoLoop>
  const hasId = typeof item.id === 'string' || typeof item.id === 'number'
  return hasId
    && typeof item.start === 'number' && Number.isFinite(item.start)
    && typeof item.end === 'number' && Number.isFinite(item.end)
    && item.end > item.start
    && typeof item.label === 'string'
}

export function normalizeLoops(raw: unknown): VideoLoop[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(validLoop).map((item) => {
    const loop: VideoLoop = {
      id: item.id, start: item.start, end: item.end, label: item.label,
    }
    if (typeof item.sectionKey === 'string' && item.sectionKey) loop.sectionKey = item.sectionKey
    return loop
  })
}

function browserStorage(): StorageLike | undefined {
  if (typeof localStorage === 'undefined') return undefined
  try {
    localStorage.getItem('__probe__')
    return localStorage
  } catch {
    return undefined
  }
}

export function loadLoops(videoId: string, storage: StorageLike = browserStorage()!): VideoLoop[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(loopsStorageKey(videoId))
    if (!raw) return []
    return normalizeLoops(JSON.parse(raw))
  } catch {
    return []
  }
}

export function saveLoops(videoId: string, loops: VideoLoop[], storage: StorageLike = browserStorage()!): void {
  if (!storage) return
  try {
    storage.setItem(loopsStorageKey(videoId), JSON.stringify(normalizeLoops(loops)))
  } catch {
    // Armazenamento cheio ou indisponível não pode quebrar a reprodução.
  }
}

export function createLoop(
  loops: VideoLoop[], start: number, end: number,
  options: { id?: string | number; label?: string; sectionKey?: string } = {},
): VideoLoop[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return loops
  const loop: VideoLoop = {
    id: options.id ?? Date.now(),
    start, end,
    label: options.label ?? `Trecho ${loops.length + 1}`,
  }
  if (options.sectionKey) loop.sectionKey = options.sectionKey
  return [...loops, loop]
}

export function deleteLoop(loops: VideoLoop[], id: string | number): VideoLoop[] {
  return loops.filter((loop) => loop.id !== id)
}

export function loopAt(loops: VideoLoop[], time: number): VideoLoop | undefined {
  if (!Number.isFinite(time)) return undefined
  return loops.find((loop) => time >= loop.start && time < loop.end)
}
