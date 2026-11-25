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
