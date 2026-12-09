// Caminho único de renderização da cifra na tela: seção verde, acordes laranja e letra branca.
import { forwardRef, type CSSProperties } from 'react'
import { CHORD_RE, parseSheet, renderChordLine } from '../lib/chords'
import { sheetLineColor, sheetTextSegments, type SheetColors } from '../lib/sheetRender'

export type ChordSheetProps = {
  content: string
  colors?: Partial<SheetColors>
  className?: string
  style?: CSSProperties
  ariaLabel?: string
  showChords?: boolean
  uppercase?: boolean
  lineIndexOffset?: number
  activeSectionIndex?: number
  activeRange?: [number, number]
  onChordClick?: (chord: string) => void
  chordTitle?: (chord: string) => string | undefined
  chordTransform?: (text: string) => string
  sectionClassName?: string
  chordClassName?: string
  lyricClassName?: string
}

const ChordSheet = forwardRef<HTMLDivElement, ChordSheetProps>(function ChordSheet({
  content, colors, className, style, ariaLabel, showChords = true, uppercase = false,
  lineIndexOffset = 0, activeSectionIndex, activeRange, onChordClick, chordTitle, chordTransform,
  sectionClassName, chordClassName, lyricClassName,
}, ref) {
  const lines = parseSheet(content)
  return <div ref={ref} className={['chord-sheet', className].filter(Boolean).join(' ')} style={style} aria-label={ariaLabel}>
    {lines.map((line, index) => {
      const sheetIndex = index + lineIndexOffset
      const color = sheetLineColor(line, colors)
      const inPart = activeRange ? index >= activeRange[0] && index <= activeRange[1] : false
      const partAttrs = inPart ? { 'data-active-part': 'true' } : {}
      if (line.kind === 'chord' && !showChords) return null
      if (line.kind === 'section') return <div key={index} data-sheet-line={sheetIndex} {...partAttrs}
        data-active-section={index === activeSectionIndex ? 'true' : undefined}
        className={`mb-2 mt-4 font-sans font-semibold text-info ${index === activeSectionIndex ? 'section-active' : ''} ${inPart ? 'part-active' : ''} ${sectionClassName ?? ''}`}
        style={{ color }}>{line.text.trim()}</div>
      if (line.kind === 'chord') {
        const transformed = chordTransform ? chordTransform(line.text) : line.text
        const rendered = uppercase ? transformed.toUpperCase() : transformed
        const token = line.text.match(new RegExp(CHORD_RE.source))?.[0] || ''
        const title = chordTitle?.(token)
        return <div key={index} data-chord-line data-sheet-line={sheetIndex} {...partAttrs}
          className={`text-accent ${inPart ? 'part-active' : ''} ${chordClassName ?? ''}`}
          style={{ color, cursor: title && onChordClick ? 'pointer' : undefined }}
          title={title}
          onClick={title && onChordClick ? () => onChordClick(token) : undefined}>{renderChordLine(rendered)}</div>
      }
      if (line.kind === 'blank') return <div key={index} data-sheet-line={sheetIndex} {...partAttrs} className={inPart ? 'part-active' : undefined}>&nbsp;</div>
      const display = uppercase ? line.text.trim().toUpperCase() : line.text.trim()
      return <div key={index} data-sheet-line={sheetIndex} data-colored-line {...partAttrs} className={`${inPart ? 'part-active' : ''} ${lyricClassName ?? ''}`} style={{ color }}>
        {sheetTextSegments(display, colors).map((segment, position) => <span key={position}
          style={{ color: segment.color, fontWeight: segment.bold ? 700 : undefined, fontStyle: segment.italic ? 'italic' : undefined }}>{segment.text}</span>)}
      </div>
    })}
  </div>
})

export default ChordSheet
