import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Braces, Bold, Hash, Italic, ListOrdered, Music2, Search, Type } from 'lucide-react'
import { CHORD_RE, parseSheet } from '../lib/chords'
import { parseSongSections, scrollToSongSection } from '../lib/songSections'
import { Button, Card, Field } from './ui'
import ChordSheet from './ChordSheet'
import SheetSectionControls from './SheetSectionControls'

const SECTIONS = ['Intro', 'Verso 1', 'Verso 2', 'Pré-refrão', 'Refrão', 'Ponte', 'Solo', 'Final']
const CHORD_DATABASE = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B',
  'Cm', 'C#m', 'Dbm', 'Dm', 'D#m', 'Ebm', 'Em', 'Fm', 'F#m', 'Gbm', 'Gm', 'G#m', 'Abm', 'Am', 'A#m', 'Bbm', 'Bm',
  'C7', 'D7', 'E7', 'F7', 'G7', 'A7', 'B7', 'Cmaj7', 'Dmaj7', 'Emaj7', 'Fmaj7', 'Gmaj7', 'Amaj7', 'Bmaj7',
  'Cadd9', 'G/B', 'D/F#', 'Asus4', 'Dsus4', 'Esus4', 'Bm7', 'F#m7']

export default function SongEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [fontSize, setFontSize] = useState(16)
  const [showChordPicker, setShowChordPicker] = useState(false)
  const [chordSearch, setChordSearch] = useState('')
  const lines = useMemo(() => parseSheet(value), [value])
  const sections = useMemo(() => parseSongSections(value), [value])
  const chordCount = useMemo(() => [...value.matchAll(CHORD_RE)].length, [value])
  const sectionCount = lines.filter((l) => l.kind === 'section').length

  function insert(text: string, pad = '') {
    const el = ref.current
    if (!el) { onChange(value + text); return }
    const start = el.selectionStart
    const end = el.selectionEnd
    const atLineStart = start === 0 || value[start - 1] === '\n'
    const prefix = atLineStart ? '' : '\n'
    const next = value.slice(0, start) + prefix + text + pad + value.slice(end)
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      const pos = start + prefix.length + text.length + pad.length
      el.setSelectionRange(pos, pos)
    })
  }

  function applyFormatting(format: 'bold' | 'italic' | 'section') {
    const el = ref.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.slice(start, end)
    if (!selected) return
    let formatted = selected
    if (format === 'bold') formatted = `**${selected}**`
    if (format === 'italic') formatted = `_${selected}_`
    if (format === 'section') formatted = `[${selected}]`
    const next = value.slice(0, start) + formatted + value.slice(end)
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + formatted.length, start + formatted.length)
    })
  }

  function insertChord(chord: string) {
    const el = ref.current
    if (!el) { onChange(value + chord); setShowChordPicker(false); return }
    const start = el.selectionStart
    const end = el.selectionEnd
    const next = value.slice(0, start) + chord + value.slice(end)
    onChange(next)
    setShowChordPicker(false)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + chord.length, start + chord.length)
    })
  }

  const filteredChords = CHORD_DATABASE.filter((c) =>
    c.toLowerCase().includes(chordSearch.trim().toLowerCase())
  )

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-4">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-1 border-b border-border bg-surface-2 px-2 py-2">
            <span className="mr-1 flex items-center gap-1 text-xs font-semibold text-muted"><Type size={13} /> Seções</span>
            {SECTIONS.map((s) => (
              <Button key={s} size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => insert(`[${s}]`, '\n')}>
                [{s}]
              </Button>
            ))}
            <span className="mx-1 h-5 w-px bg-border" />
            <span className="mr-1 flex items-center gap-1 text-xs font-semibold text-muted"><Music2 size={13} /> Ferramentas</span>
            <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => applyFormatting('bold')} title="Negrito"><Bold size={13} /></Button>
            <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => applyFormatting('italic')} title="Itálico"><Italic size={13} /></Button>
            <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => applyFormatting('section')} title="Transformar em seção">[Seção]</Button>
            <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => insert('  ', '')} title="Recuo"><Braces size={13} /> Recuo</Button>
            <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => insert('# ', '')} title="Marcador">#</Button>
            <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => setShowChordPicker((v) => !v)} title="Dicionário de acordes">
              <Music2 size={13} /> Acordes
            </Button>
            <span className="mx-1 h-5 w-px bg-border" />
            <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => setFontSize((n) => Math.max(12, n - 2))} title="Diminuir fonte"><Type size={13} />-</Button>
            <span className="text-xs text-muted tabular-nums">{fontSize}px</span>
            <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => setFontSize((n) => Math.min(24, n + 2))} title="Aumentar fonte"><Type size={13} />+</Button>
          </div>
          <textarea
            ref={ref}
            aria-label="Cifra"
            spellCheck={false}
            value={value}
            onChange={(e) => { onChange(e.target.value); setActiveKey(null) }}
            onKeyDown={(e) => { if (e.key === 'Tab') { e.preventDefault(); insert('  ') } }}
            placeholder={'[Verso 1]\n  C        G        Am      F\n  Escreva a letra aqui alinhada aos acordes\n\n[Refrão]\n  F      C      G      C\n  ...'}
            className="scrollbar h-[520px] w-full resize-y bg-bg p-4 font-mono outline-none placeholder:text-muted/50"
            style={{ fontSize: `${fontSize}px`, lineHeight: 1.7 }}
          />
          <div className="flex flex-wrap gap-4 border-t border-border px-4 py-2 text-xs text-muted">
            <span className="flex items-center gap-1"><Hash size={12} /> {lines.length} linhas</span>
            <span className="flex items-center gap-1"><Music2 size={12} /> {chordCount} acordes</span>
            <span className="flex items-center gap-1"><ListOrdered size={12} /> {sectionCount} seções</span>
          </div>
        </Card>
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-surface-2 px-4 py-2 text-xs font-semibold text-muted">PRÉVIA EM TEMPO REAL</div>
          <div className="relative">
            <ChordSheet
              ref={previewRef}
              content={value}
              ariaLabel="Prévia da cifra"
              className="scrollbar h-[520px] overflow-auto bg-bg p-4"
              style={{ fontSize: `${fontSize}px` }}
            />
            <SheetSectionControls
              sections={sections.map((s) => ({ name: s.name, line: s.occurrence, key: s.key, label: s.label }))}
              activeKey={activeKey ?? undefined}
              compact
              onSelect={(item) => {
                const section = sections.find((s) => s.key === item.key)
                if (!section) return
                setActiveKey(section.key)
                scrollToSongSection(previewRef.current, value, section)
              }}
            />
          </div>
        </Card>
      </div>
      <div className="space-y-4">
        {showChordPicker && (
          <Card className="overflow-hidden">
            <div className="border-b border-border bg-surface-2 px-4 py-2 text-xs font-semibold text-muted">DICIONÁRIO DE ACORDES</div>
            <div className="space-y-3 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  aria-label="Buscar acorde"
                  value={chordSearch}
                  onChange={(e) => setChordSearch(e.target.value)}
                  placeholder="Buscar acorde..."
                  className="field pl-9"
                />
              </div>
              <div className="grid max-h-[400px] grid-cols-3 gap-2 overflow-y-auto">
                {filteredChords.map((chord) => (
                  <Button
                    key={chord}
                    size="sm"
                    variant="secondary"
                    onClick={() => insertChord(chord)}
                    className="border-border hover:bg-accent hover:text-on-accent"
                  >
                    {chord}
                  </Button>
                ))}
                {filteredChords.length === 0 && (
                  <p className="col-span-3 py-4 text-center text-xs text-muted">Nenhum acorde encontrado.</p>
                )}
              </div>
            </div>
          </Card>
        )}
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-surface-2 px-4 py-2 text-xs font-semibold text-muted">DICAS DE FORMATAÇÃO</div>
          <div className="space-y-2 p-4 text-sm text-muted">
            <p>• Acordes acima das palavras</p>
            <p>• Use [Seção] para marcadores</p>
            <p>• **texto** = negrito</p>
            <p>• _texto_ = itálico</p>
            <p>• Deixe linha vazia entre versos</p>
            <p>• Tab insere recuo de 2 espaços</p>
          </div>
        </Card>
      </div>
    </div>
  )
}
