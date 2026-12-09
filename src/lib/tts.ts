export interface SpeakOptions {
  voice?: SpeechSynthesisVoice | null
  rate?: number
  pitch?: number
  volume?: number
  lang?: string
  onBoundary?: (charIndex: number) => void
  onStart?: () => void
  onEnd?: () => void
  onError?: (event: any) => void
}

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

function synth(): any {
  if (typeof window === 'undefined') return null
  return (window as any).speechSynthesis ?? null
}

export function getVoices(): SpeechSynthesisVoice[] {
  const s = synth()
  if (!s) return []
  try {
    const v = s.getVoices?.()
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export function pickPortugueseVoice(voices: SpeechSynthesisVoice[] = getVoices()): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null
  const pt = voices.filter((v) => /^pt/i.test(v.lang || ''))
  const br = pt.find((v) => /pt[-_]BR/i.test(v.lang || '')) || pt.find((v) => /brazil/i.test(v.name || ''))
  return br || pt[0] || null
}

export function createUtterance(text: string): any {
  if (typeof window === 'undefined') return null
  const Ctor = (window as any).SpeechSynthesisUtterance
  if (typeof Ctor === 'function') {
    try { return new Ctor(text) } catch { /* fall through */ }
  }
  return { text, voice: null, rate: 1, pitch: 1, volume: 1, lang: '', onboundary: null, onstart: null, onend: null, onerror: null }
}

export function speakText(text: string, opts: SpeakOptions = {}): any {
  const s = synth()
  if (!s || !text || !text.trim()) return null
  try { s.cancel?.() } catch { /* ignore */ }
  const u = createUtterance(text)
  if (!u) return null
  u.text = text
  const voice = opts.voice !== undefined ? opts.voice : pickPortugueseVoice()
  if (voice) u.voice = voice
  if (opts.lang) u.lang = opts.lang
  else if (!voice) u.lang = 'pt-BR'
  u.rate = opts.rate ?? 1
  u.pitch = opts.pitch ?? 1
  u.volume = opts.volume ?? 1
  if (opts.onBoundary) u.onboundary = (e: any) => opts.onBoundary!(typeof e?.charIndex === 'number' ? e.charIndex : 0)
  if (opts.onStart) u.onstart = opts.onStart
  if (opts.onEnd) u.onend = opts.onEnd
  if (opts.onError) u.onerror = opts.onError
  try { s.speak(u) } catch { return null }
  return u
}

export function cancelSpeech(): void {
  const s = synth()
  if (s) try { s.cancel?.() } catch { /* ignore */ }
}

export function pauseSpeech(): void {
  const s = synth()
  if (s) try { s.pause?.() } catch { /* ignore */ }
}

export function resumeSpeech(): void {
  const s = synth()
  if (s) try { s.resume?.() } catch { /* ignore */ }
}

export function isSpeaking(): boolean {
  const s = synth()
  return !!s && !!s.speaking
}

export function isPaused(): boolean {
  const s = synth()
  return !!s && !!s.paused
}

export function verseOffsets(verses: { verse: number; text: string }[]): { verse: number; start: number; end: number }[] {
  const out: { verse: number; start: number; end: number }[] = []
  let cursor = 0
  for (const v of verses) {
    const chunk = `${v.verse}. ${v.text}`
    out.push({ verse: v.verse, start: cursor, end: cursor + chunk.length })
    cursor += chunk.length + 1
  }
  return out
}

export function verseAtOffset(offsets: { verse: number; start: number; end: number }[], charIndex: number): number | null {
  for (const o of offsets) {
    if (charIndex >= o.start && charIndex < o.end) return o.verse
  }
  if (offsets.length === 0) return null
  if (charIndex >= offsets[offsets.length - 1].end) return offsets[offsets.length - 1].verse
  return offsets[0].verse
}
