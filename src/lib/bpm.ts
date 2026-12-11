// Detecção de BPM: (1) arquivo de áudio local, (2) APIs grátis pela internet e (3) tap tempo.
type AudioContextCtor = new () => AudioContext

function context(): AudioContext {
  const Ctor: AudioContextCtor | undefined =
    window.AudioContext || (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
  if (!Ctor) throw new Error('Este navegador não suporta análise de áudio.')
  return new Ctor()
}

/**
 * Estima o tempo de um arquivo de áudio carregado pelo próprio usuário.
 * O arquivo nunca sai do dispositivo.
 */
export async function detectBpmFromFile(file: File): Promise<number> {
  if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name)) {
    throw new Error('Escolha um arquivo de áudio.')
  }
  if (file.size > 25 * 1024 * 1024) throw new Error('Arquivo maior que 25 MB.')
  const ctx = context()
  try {
    const audio = await ctx.decodeAudioData(await file.arrayBuffer())
    const channel = audio.getChannelData(0)
    const sampleRate = audio.sampleRate
    const hop = Math.max(1, Math.floor(sampleRate / 100)) // quadros de 10 ms
    const frames = Math.floor(channel.length / hop)
    if (frames < 100) throw new Error('Áudio muito curto para detectar o tempo.')

    const energy = new Float32Array(frames)
    for (let i = 0; i < frames; i++) {
      let sum = 0
      let n = 0
      for (let j = i * hop; j < (i + 1) * hop && j < channel.length; j += 4) {
        sum += channel[j] * channel[j]
        n++
      }
      energy[i] = n ? sum / n : 0
    }
    const onset = new Float32Array(frames)
    for (let i = 1; i < frames; i++) onset[i] = Math.max(0, energy[i] - energy[i - 1])

    // 60–200 BPM => atraso de 300–1000 ms entre batidas.
    const minLag = 30
    const maxLag = 100
    let bestLag = 0
    let bestScore = -Infinity
    for (let lag = minLag; lag <= maxLag && lag < frames; lag++) {
      let sum = 0
      for (let i = lag; i < frames; i++) sum += onset[i] * onset[i - lag]
      const score = sum / (frames - lag)
      if (score > bestScore) { bestScore = score; bestLag = lag }
    }
    if (!bestLag || bestScore <= 0) throw new Error('Não foi possível detectar um tempo estável.')
    const bpm = Math.round(60 / (bestLag / 100))
    return Math.max(20, Math.min(400, bpm))
  } finally {
    await ctx.close().catch(() => undefined)
  }
}

/* ------------------------------------------------------------------ *
 * BPM pela internet (grátis, sem chave)                               *
 *                                                                     *
 * Deezer: único serviço público que devolve BPM real por título e     *
 * artista sem cadastro. A API bloqueia CORS, então usamos JSONP.      *
 * GetSongBPM é opcional: só entra se VITE_GETSONGBPM_KEY existir.     *
 * ------------------------------------------------------------------ */

const DEEZER_API = 'https://api.deezer.com'

export type BpmSource = 'deezer' | 'getsongbpm'

export type BpmMatch = {
  bpm: number
  source: BpmSource
  trackTitle?: string
  trackArtist?: string
}

export type BpmRequest = (url: string) => Promise<unknown>

/** Arredonda e dobra/divide o tempo para a faixa usual de 60–200 BPM. */
export function normalizeBpm(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : Number(value)
  if (!Number.isFinite(n) || n < 20 || n > 400) return null
  let bpm = n
  while (bpm < 60) bpm *= 2
  while (bpm > 200) bpm /= 2
  return Math.round(bpm)
}

export function buildDeezerSearchUrl(title: string, artist?: string): string {
  const parts = [`track:"${title.trim()}"`]
  if (artist?.trim()) parts.push(`artist:"${artist.trim()}"`)
  return `${DEEZER_API}/search?q=${encodeURIComponent(parts.join(' '))}&limit=5&output=jsonp&callback=__CALLBACK__`
}

export function buildDeezerTrackUrl(id: number): string {
  return `${DEEZER_API}/track/${id}?output=jsonp&callback=__CALLBACK__`
}

export function parseDeezerSearch(payload: unknown): { id: number; title: string; artist: string } | null {
  return parseDeezerCandidates(payload)[0] ?? null
}

/** Lista até 5 resultados da busca (o primeiro nem sempre é a versão certa). */
export function parseDeezerCandidates(payload: unknown): { id: number; title: string; artist: string }[] {
  const data = (payload as { data?: unknown } | null)?.data
  if (!Array.isArray(data)) return []
  return data
    .filter((item): item is { id: number; title?: unknown; artist?: { name?: unknown } } => typeof (item as { id?: unknown })?.id === 'number')
    .slice(0, 5)
    .map((item) => ({
      id: item.id,
      title: String(item.title ?? ''),
      artist: String(item.artist?.name ?? ''),
    }))
}

function plain(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Prioriza a versão com título/artista iguais à música que o usuário digitou. */
export function scoreDeezerCandidate(
  candidate: { title: string; artist: string },
  query: { title: string; artist?: string },
): number {
  const title = plain(candidate.title)
  const artist = plain(candidate.artist)
  const wantedTitle = plain(query.title)
  const wantedArtist = plain(query.artist ?? '')
  let score = 0
  if (title === wantedTitle) score += 4
  else if (title.startsWith(wantedTitle)) score += 2
  else if (title.includes(wantedTitle)) score += 1
  if (wantedArtist) {
    if (artist === wantedArtist) score += 4
    else if (artist.includes(wantedArtist) || wantedArtist.includes(artist)) score += 2
  }
  return score
}

export function parseDeezerBpm(payload: unknown): number | null {
  return normalizeBpm((payload as { bpm?: unknown } | null)?.bpm)
}

export function buildGetSongBpmUrl(title: string, artist: string | undefined, key: string): string | null {
  const apiKey = key.trim()
  if (!apiKey) return null
  const lookup = artist?.trim() ? `song:${title.trim()} artist:${artist.trim()}` : `song:${title.trim()}`
  return `https://api.getsongbpm.com/search/?api_key=${encodeURIComponent(apiKey)}&type=both&lookup=${encodeURIComponent(lookup)}`
}

export function parseGetSongBpm(payload: unknown): number | null {
  const search = (payload as { search?: unknown } | null)?.search
  if (!Array.isArray(search) || search.length === 0) return null
  return normalizeBpm((search[0] as { tempo?: unknown })?.tempo)
}

function envGetSongBpmKey(): string {
  return ((import.meta.env?.VITE_GETSONGBPM_KEY as string | undefined) ?? '').trim()
}

let callbackSeq = 0

/** JSONP: a API do Deezer não libera CORS, mas aceita `callback=`. */
function jsonpRequest(url: string, timeoutMs = 8000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      reject(new Error('Consulta de BPM indisponível neste ambiente.'))
      return
    }
    const name = `__mrqBpm${Date.now()}${callbackSeq++}`
    const script = document.createElement('script')
    let timer = 0
    const cleanup = () => {
      window.clearTimeout(timer)
      delete (window as unknown as Record<string, unknown>)[name]
      script.remove()
    }
    timer = window.setTimeout(() => {
      cleanup()
      reject(new Error('Tempo esgotado ao consultar o BPM.'))
    }, timeoutMs)
    ;(window as unknown as Record<string, unknown>)[name] = (data: unknown) => {
      cleanup()
      resolve(data)
    }
    script.onerror = () => {
      cleanup()
      reject(new Error('Falha ao consultar o BPM.'))
    }
    script.src = url.replace('__CALLBACK__', name)
    document.head.appendChild(script)
  })
}

/**
 * Procura o BPM de uma música pelo título/artista.
 * Devolve `null` quando as fontes responderam mas não conhecem o tempo.
 * Lança erro quando nenhuma consulta chegou a completar (ex.: sem internet).
 */
export async function detectBpmOnline(
  query: { title: string; artist?: string },
  options: { request?: BpmRequest; getSongBpmKey?: string; timeoutMs?: number } = {},
): Promise<BpmMatch | null> {
  const title = query.title?.trim()
  if (!title) throw new Error('Informe o título da música para buscar o BPM.')
  const artist = query.artist?.trim() || ''
  const request = options.request ?? ((url: string) => jsonpRequest(url, options.timeoutMs))
  const key = options.getSongBpmKey ?? envGetSongBpmKey()
  let answered = 0
  let failed = 0

  try {
    const candidates = parseDeezerCandidates(await request(buildDeezerSearchUrl(title, artist)))
    answered += 1
    const ranked = candidates
      .map((candidate, index) => ({ candidate, index, score: scoreDeezerCandidate(candidate, { title, artist }) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
    for (const { candidate } of ranked) {
      const bpm = parseDeezerBpm(await request(buildDeezerTrackUrl(candidate.id)))
      if (bpm) return { bpm, source: 'deezer', trackTitle: candidate.title, trackArtist: candidate.artist }
    }
  } catch {
    failed += 1
  }

  const songBpmUrl = buildGetSongBpmUrl(title, artist, key)
  if (songBpmUrl) {
    try {
      const bpm = parseGetSongBpm(await request(songBpmUrl))
      answered += 1
      if (bpm) return { bpm, source: 'getsongbpm', trackTitle: title, trackArtist: artist || undefined }
    } catch {
      failed += 1
    }
  }

  if (failed > 0 && answered === 0) {
    throw new Error('Sem internet para consultar o BPM. Use o arquivo de áudio ou o tap tempo.')
  }
  return null
}

/* ------------------------------------------------------------------ *
 * Tap tempo: descobre o BPM pelo ritmo dos cliques                    *
 * ------------------------------------------------------------------ */

export type TapState = { bpm: number | null; taps: number; confident: boolean }

export class TapTempo {
  private times: number[] = []

  private static readonly MAX_TAPS = 9
  private static readonly RESET_AFTER_MS = 3000
  private static readonly MIN_GAP_MS = 150
  private static readonly MAX_GAP_MS = 2000

  /** Registra um clique; `now` em milissegundos permite testes determinísticos. */
  tap(now: number = Date.now()): TapState {
    const last = this.times[this.times.length - 1]
    if (last !== undefined && now - last > TapTempo.RESET_AFTER_MS) this.times = []
    if (last !== undefined && now - last < TapTempo.MIN_GAP_MS) return this.state()
    this.times.push(now)
    if (this.times.length > TapTempo.MAX_TAPS) this.times.shift()
    return this.state()
  }

  reset(): void {
    this.times = []
  }

  state(): TapState {
    const gaps: number[] = []
    for (let i = 1; i < this.times.length; i += 1) {
      const gap = this.times[i] - this.times[i - 1]
      if (gap >= TapTempo.MIN_GAP_MS && gap <= TapTempo.MAX_GAP_MS) gaps.push(gap)
    }
    if (gaps.length === 0) return { bpm: null, taps: this.times.length, confident: false }
    const sorted = [...gaps].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
    const bpm = normalizeBpm(60000 / median)
    return { bpm, taps: this.times.length, confident: bpm !== null && this.times.length >= 3 }
  }
}
