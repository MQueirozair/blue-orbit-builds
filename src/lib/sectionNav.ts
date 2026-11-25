import { normalizeText } from './textUtils'

export interface SectionRef {
  name: string
  occurrence?: number
}

export const SECTION_COLORS: Array<{ test: RegExp; color: string }> = [
  { test: /intro/, color: '#1f6fa8' },
  { test: /refr|coro/, color: '#56233a' },
  { test: /ponte|bridge|passagem/, color: '#3e2e62' },
  { test: /instrumental|solo|interludio|interlude/, color: '#1a4034' },
  { test: /verso|parte|estrofe|verse/, color: '#1f3150' },
]

export const DEFAULT_COLOR = '#2b313a'
export const ACTIVE_COLOR = '#00FF7F'

export function sectionColor(name: string): string {
  const normalized = normalizeText(name)
  const found = SECTION_COLORS.find((entry) => entry.test.test(normalized))
  return found ? found.color : DEFAULT_COLOR
}

const ABBREVIATIONS: Array<{ test: RegExp; abbr: string }> = [
  { test: /pre.?refr|pre.?coro/, abbr: 'PR' },
  { test: /refr|coro/, abbr: 'REF' },
  { test: /intro|introducao/, abbr: 'INT' },
  { test: /ponte|bridge|passagem/, abbr: 'PON' },
  { test: /instrumental|solo|interludio|interlude/, abbr: 'SOL' },
  { test: /final|outro|coda/, abbr: 'FIN' },
  { test: /verso|estrofe|parte|verse/, abbr: 'V' },
]

const NUMBERED = /^(V|REF|PR|PON)$/

export function abbreviateSection(section: SectionRef): string {
  const raw = (section.name || '').trim()
  const normalized = normalizeText(raw)
  const found = ABBREVIATIONS.find((entry) => entry.test.test(normalized))
  const base = found ? found.abbr : normalized.slice(0, 3).toUpperCase()
  const occurrenceMatch = raw.match(/\b(\d+)\s*$/)
  const occurrence = section.occurrence ?? (occurrenceMatch ? Number(occurrenceMatch[1]) : 1)
  if (NUMBERED.test(base)) return occurrence > 1 ? `${base} ${occurrence}` : base
  return occurrence > 1 ? `${base}${occurrence}` : base
}

export function withOpacity(hex: string, percent: number): string {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const alpha = Math.min(Math.max(percent, 10), 100) / 100
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function getSectionNavOpacity(): number {
  try {
    const saved = JSON.parse(localStorage.getItem('mrqCifrasSettings') || '{}') as { opacity?: unknown }
    const value = Number(saved.opacity)
    return Number.isFinite(value) && value >= 10 ? value : 85
  } catch {
    return 85
  }
}
