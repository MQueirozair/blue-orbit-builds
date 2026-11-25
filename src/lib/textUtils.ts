const ARTICLES = /^(os|as|uns|umas|uma|um|the|an|a|o)\s+/i
const CHORD_QUALITY = '(?:m|mi|min|M|Maj|maj|Δ|dim|°|aug|\\+|ø|sus[24])?'
const CHORD_EXTENSION = '(?:5|6|7|9|11|13)?'
const CHORD_MODIFIER = '(?:(?:add|no|alt)\\d*)?'
const CHORD_PART = `[A-G][#b]?${CHORD_QUALITY}${CHORD_EXTENSION}${CHORD_MODIFIER}(?:\\([^)]+\\))?`
const CHORD_PATTERN = new RegExp(`^${CHORD_PART}(?:/[A-G][#b]?)?$`)
const CHORD_TOKEN = new RegExp(CHORD_PATTERN.source, 'i')

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export function normalizeForSort(text: string): string {
  const normalized = normalizeText(text).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
  return normalized.replace(ARTICLES, '')
}

export function searchInMultipleFields(term: string, ...fields: Array<string | undefined | null>): boolean {
  const needle = normalizeText(term)
  if (!needle) return true
  return fields.some((field) => field != null && normalizeText(field).includes(needle))
}

export function isSectionLine(line: string): boolean {
  return /^\s*\[.*\]\s*$/.test(line)
}

export function isChordToken(token: string): boolean {
  return CHORD_TOKEN.test(token.trim())
}

export function isChordLineLoose(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return false
  const chords = tokens.filter((token) => isChordToken(token)).length
  if (chords === tokens.length) return true
  if (chords >= 1 && chords / tokens.length >= 0.7) return true
  return tokens.length <= 4 && chords / tokens.length >= 0.5
}
