export interface SongSection {
  key: string
  name: string
  occurrence: number
  label: string
}

export function parseSongSections(lyrics: string): SongSection[] {
  const sections: SongSection[] = []
  const counts = new Map<string, number>()

  for (const rawLine of lyrics.split('\n')) {
    const line = rawLine.trim()
    if (!/^\[.*\]$/.test(line)) continue

    const name = line.slice(1, -1).trim()
    if (!name) continue

    const occurrence = (counts.get(name) ?? 0) + 1
    counts.set(name, occurrence)

    sections.push({
      key: `${name}#${occurrence}`,
      name,
      occurrence,
      label: occurrence === 1 ? name : `${name} ${occurrence}`,
    })
  }

  return sections
}

export function scrollToSongSection(el: HTMLElement | null, text: string, section: SongSection): boolean {
  if (!el) return false
  const lines = text.split('\n')
  const marker = `[${section.name}]`
  let seen = 0
  let index = -1
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim() !== marker) continue
    seen += 1
    if (seen === section.occurrence) { index = i; break }
  }
  if (index < 0) return false
  const scrollable = el.scrollHeight - el.clientHeight
  if (scrollable <= 0) return false
  el.scrollTop = Math.max(0, Math.min(scrollable, (index / Math.max(1, lines.length - 1)) * scrollable))
  return true
}
