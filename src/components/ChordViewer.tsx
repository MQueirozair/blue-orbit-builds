import { useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft, ChevronRight, Eye, EyeOff, Maximize2, Minus, Plus, Printer,
  Repeat, Music2, FileText, Guitar,
} from 'lucide-react'
import type { Song } from '../lib/types'
import { parseSheet, renderChordLine, transposeSheet, KEYS, keyName, type Notation } from '../lib/chords'
import { store } from '../lib/store'
import { Button, Select, Textarea, useToast } from './ui'

export default function ChordViewer({ song, baseTranspose = 0, mode = 'reading', onPlay }: { song: Song; baseTranspose?: number; mode?: 'reading' | 'performance'; onPlay?: () => void }) {
  const toast = useToast()
  const [semitones, setSemitones] = useState(baseTranspose)
  const [capo, setCapo] = useState(0)
  const [notation, setNotation] = useState<Notation>('auto')
  const [zoom, setZoom] = useState(100)
  const [showChords, setShowChords] = useState(true)
  const [showField, setShowField] = useState(false)
  const [loop, setLoop] = useState(false)
  const [activeSection, setActiveSection] = useState(0)
  const [printCols, setPrintCols] = useState<1 | 2>(1)
  const [printFont, setPrintFont] = useState(12)
  const [fieldText, setFieldText] = useState(song.content)

  useEffect(() => setSemitones(baseTranspose), [baseTranspose])
  useEffect(() => setFieldText(song.content), [song.content])

  const shift = semitones + capo
  const content = useMemo(() => transposeSheet(song.content, shift, song.key, notation), [song.content, shift, song.key, notation])
  const lines = useMemo(() => parseSheet(content), [content])
  const sections = useMemo(() => lines.filter((l) => l.kind === 'section'), [lines])
  const start = sections[activeSection] ? lines.indexOf(sections[activeSection]) : 0
  const end = sections[activeSection + 1] ? lines.indexOf(sections[activeSection + 1]) : lines.length
  const visible = sections.length && mode === 'performance' ? lines.slice(start, end) : lines

  function step(dir: number) {
    if (!sections.length) return
    setActiveSection((n) => {
      const next = n + dir
      return loop ? (next + sections.length) % sections.length : Math.max(0, Math.min(sections.length - 1, next))
    })
    onPlay?.()
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
      if (e.code === 'Space') { e.preventDefault(); step(1) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  return <div>
    <div className="no-print mb-3 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface p-2">
      <Select aria-label="Tom" value={song.key} onChange={(e) => { setCapo(0); setSemitones(KEYS.indexOf(e.target.value) - KEYS.indexOf(song.key)) }} className="!w-24">
        {KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
      </Select>
      <Button size="sm" aria-label="Diminuir um semitom" onClick={() => setSemitones((n) => n - 1)}><Minus size={14} /></Button>
      <span className="min-w-12 text-center font-mono text-sm text-accent" aria-live="polite">{semitones > 0 ? `+${semitones}` : semitones}</span>
      <Button size="sm" aria-label="Aumentar um semitom" onClick={() => setSemitones((n) => n + 1)}><Plus size={14} /></Button>
      <span className="mx-1 h-6 w-px bg-border" />
      <label className="flex items-center gap-1 text-xs text-muted"><Guitar size={14} className="text-accent" /> Capo
        <Select aria-label="Capotraste" value={capo} onChange={(e) => setCapo(Number(e.target.value))} className="!w-16 !py-1 !text-xs">
          {Array.from({ length: 13 }, (_, i) => <option key={i} value={i}>{i}</option>)}
        </Select>
      </label>
      <Button size="sm" variant="ghost" aria-label="Alternar notação com sustenido ou bemol" title="Alternar sustenido/bemol"
        onClick={() => setNotation(notation === 'flat' ? 'sharp' : 'flat')}>
        {notation === 'flat' ? '♭' : '♯'}
      </Button>
      <span className="chip !py-1 !text-xs" title="Tom que soa com capo e transposição">Soa {keyName(song.key, shift, notation)}</span>
      <span className="mx-1 h-6 w-px bg-border" />
      <Button size="sm" aria-label="Diminuir zoom" onClick={() => setZoom((z) => Math.max(70, z - 10))}><Minus size={14} /></Button>
      <span className="min-w-10 text-center text-xs text-muted">{zoom}%</span>
      <Button size="sm" aria-label="Aumentar zoom" onClick={() => setZoom((z) => Math.min(180, z + 10))}><Plus size={14} /></Button>
      <Button size="sm" variant={zoom === 100 ? 'ghost' : 'secondary'} aria-label="Resetar zoom" onClick={() => setZoom(100)}><Maximize2 size={14} /></Button>
      <span className="mx-1 h-6 w-px bg-border" />
      <Button size="sm" variant="ghost" aria-pressed={showChords} onClick={() => setShowChords(!showChords)}>
        {showChords ? <Eye size={14} /> : <EyeOff size={14} />} Acordes
      </Button>
      <Button size="sm" variant={showField ? 'primary' : 'ghost'} aria-pressed={showField} aria-label="Mostrar ou ocultar campo da cifra"
        onClick={() => setShowField(!showField)}><FileText size={14} /> Campo</Button>
      <Button size="sm" variant={loop ? 'primary' : 'ghost'} aria-pressed={loop} onClick={() => setLoop(!loop)}><Repeat size={14} /> Loop</Button>
      <label className="flex items-center gap-1 text-xs text-muted">PDF
        <Select aria-label="Colunas no PDF" value={printCols} onChange={(e) => setPrintCols(Number(e.target.value) as 1 | 2)} className="!w-16 !py-1 !text-xs">
          <option value={1}>1 coluna</option><option value={2}>2 colunas</option>
        </Select>
        <Select aria-label="Tamanho da fonte no PDF" value={printFont} onChange={(e) => setPrintFont(Number(e.target.value))} className="!w-16 !py-1 !text-xs">
          {[10, 11, 12, 14, 16].map((n) => <option key={n} value={n}>{n}pt</option>)}
        </Select>
      </label>
      <Button size="sm" variant="ghost" onClick={() => window.print()}><Printer size={14} /> Imprimir</Button>
      <div className="ml-auto flex items-center gap-1">
        <Button size="sm" aria-label="Seção anterior" onClick={() => step(-1)}><ChevronLeft size={15} /></Button>
        <span className="min-w-16 text-center text-xs text-muted">{sections.length ? sections[activeSection].text.replace(/[\[\]]/g, '') : '—'}</span>
        <Button size="sm" aria-label="Próxima seção" onClick={() => step(1)}><ChevronRight size={15} /></Button>
      </div>
    </div>

    {showField && <div className="no-print mb-3 rounded-md border border-border bg-surface p-3">
      <h3 className="mb-2 text-sm font-semibold">Campo da cifra</h3>
      <p className="mb-2 text-xs text-muted">Edite aqui o texto original. O visualizador acima mostra o resultado com a transposição e o capo atuais.</p>
      <Textarea aria-label="Campo da cifra" rows={8} value={fieldText} onChange={(e) => setFieldText(e.target.value)} className="font-mono !text-xs" />
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="primary" onClick={() => { store.updateSong(song.id, { content: fieldText }); toast('success', 'Campo salvo neste dispositivo.') }}>Salvar campo</Button>
        <Button size="sm" variant="ghost" onClick={() => { setFieldText(song.content); setShowField(false) }}>Cancelar</Button>
      </div>
    </div>}

    {sections.length > 0 && mode === 'reading' && <div className="no-print mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Seções da cifra">
      {sections.map((s, i) => <button key={i} role="tab" aria-selected={i === activeSection}
        className={`chip ${i === activeSection ? 'section-active !border-accent !text-accent' : 'hover:!text-text'}`}
        onClick={() => { setActiveSection(i); onPlay?.() }}>{s.text.replace(/[\[\]]/g, '')}</button>)}
    </div>}

    <div className={`sheet-print print-cols-${printCols} card scrollbar overflow-auto bg-bg p-4`} style={{ fontSize: `${zoom}%`, ['--print-font' as string]: `${printFont}pt` }}>
      <div className="chord-sheet" aria-label={`Cifra de ${song.title}`}>
        {visible.map((line, i) => {
          if (line.kind === 'chord' && !showChords) return null
          if (line.kind === 'chord') return <div key={i} className="text-accent">{renderChordLine(line.text)}</div>
          if (line.kind === 'section') return <div key={i} className="mb-2 mt-4 font-sans font-semibold text-info">{line.text}</div>
          return <div key={i}>{line.text || '\u00a0'}</div>
        })}
      </div>
    </div>
    <p className="no-print mt-2 flex items-center gap-1 text-xs text-muted"><Music2 size={12} /> Use ← → ou Espaço para trocar de seção. {loop && 'Loop ativo: o pedal volta à primeira seção no fim.'}</p>
  </div>
}
