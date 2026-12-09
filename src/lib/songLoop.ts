// Intervalos de seções e trechos do loop, derivados das linhas da cifra.
import type { SheetLine } from './chords'

export type SectionRange = { name: string; start: number; end: number }

export const loopDelays: Record<number, number> = { 1: 3000, 2: 2000, 3: 1200, 4: 700, 5: 400 }

export function sectionRanges(lines: SheetLine[]): SectionRange[] {
  const starts = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.kind === 'section')
  return starts.map(({ line, index }, i) => ({
    name: line.text.replace(/^\[|\]$/g, ''),
    start: index,
    end: starts[i + 1]?.index ?? lines.length,
  }))
}

export function buildLoopSegments(lines: SheetLine[], start: number, end: number): number[] {
  const from = Math.max(0, Math.min(start, end))
  const to = Math.min(lines.length - 1, Math.max(start, end))
  const indexes: number[] = []
  for (let i = from; i <= to; i++) indexes.push(i)
  return indexes
}
