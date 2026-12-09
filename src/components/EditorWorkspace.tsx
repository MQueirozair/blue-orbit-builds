import { useMemo, useRef, useState } from 'react'
import {
  ChevronDown, ChevronRight, EyeOff, Hash, HelpCircle, ListMusic, Music2, Redo2,
  Search, Settings2, Sparkles, Type, Undo2,
} from 'lucide-react'
import { CHORD_RE, KEYS, parseSheet, transposeSheet } from '../lib/chords'
import { harmonicField } from '../lib/harmony'
import { parseSongSections, scrollToSongSection } from '../lib/songSections'
import { Button, Card } from './ui'
import ChordSheet from './ChordSheet'
import SheetSectionControls from './SheetSectionControls'

const SECTION_NAMES = ['Intro', 'Verso', 'Pré-Refrão', 'Refrão', 'Ponte', 'Outro', 'Solo', 'Interlúdio', 'Coda', 'Bis']
const MARKERS = [
  { label: 'acorde', value: '  ' },
  { label: 'obs', value: '# ' },
  { label: 'dup', value: '(x2) ' },
  { label: 'x2', value: 'x2 ' },
  { label: 'tab', value: '(tab) ' },
  { label: 'tempo', value: '(90 bpm) ' },
]
const PROGRESSIONS = ['B F# G#m E', 'G#m E B F#', 'B E F#', 'C#m F# B', 'Bm G D A']
const TEMPLATES: Record<string, string> = {
  'Modelo completo': '[Intro]\n  C     G\n\n[Verso 1]\n  C     G     Am    F\n\n[Refrão]\n  F     C     G     C\n',
  'Louvor': '[Verso 1]\n  C     G     Am    F\n\n[Refrão]\n  F     C     G     C\n',
  'Medley': '[Intro]\n  C\n\n[Medley]\n  C     G     Am     F\n',
}

function Collapsible({ title, open, onToggle, children }: {
  title: string; open: boolean; onToggle: () => void; children: React.ReactNode
}) {
  return <div className="border-b border-border last:border-0">
    <button type="button" onClick={onToggle} aria-expanded={open}
      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-zinc-200 hover:bg-white/5">
      {open ? <ChevronDown size={14} className="text-accent" /> : <ChevronRight size={14} className="text-muted" />}
      {title}
    </button>
    {open && <div className="space-y-2 border-t border-border/60 bg-bg/40 px-3 py-2.5">{children}</div>}
  </div>
}

export default function EditorWorkspace({ value, onChange, songKey = 'C' }: {
  value: string; onChange: (v: string) => void; songKey?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const [past, setPast] = useState<string[]>([])
  const [future, setFuture] = useState<string[]>([])
  const [fontSize, setFontSize] = useState(14)
  const [showChords, setShowChords] = useState(true)
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [showSearch, setShowSearch] = useState(false)
  const [query, setQuery] = useState('')
  const [autoComplete, setAutoComplete] = useState(true)
  const [newKey, setNewKey] = useState(songKey.replace(/m$/, '') || 'C')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [open, setOpen] = useState<Record<string, boolean>>({
    templates: false, transpose: false, sections: false, progressions: true,
  })

  const lines = useMemo(() => parseSheet(value), [value])
  const sections = useMemo(() => parseSongSections(value), [value])
  const chordCount = useMemo(() => [...value.matchAll(CHORD_RE)].length, [value])
  const uniqueChords = useMemo(() => Array.from(new Set([...value.matchAll(CHORD_RE)].map((m) => m[0]))).slice(0, 10), [value])
  const sectionCount = lines.filter((l) => l.kind === 'section').length
  const lyricLines = lines.filter((l) => l.kind === 'lyric').length

  function toggle(name: string) { setOpen((prev) => ({ ...prev, [name]: !prev[name] })) }

  function commit(next: string) {
    if (next === value) return
    setPast((p) => [...p.slice(-49), value])
    setFuture([])
    onChange(next)
  }

  function placeCursor(el: HTMLTextAreaElement | null, pos: number) {
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(pos, pos)
    })
  }

  function insert(text: string, pad = '') {
    const el = ref.current
    if (!el) { commit(value + text); return }
    const start = el.selectionStart
    const end = el.selectionEnd
    const atLineStart = start === 0 || value[start - 1] === '\n'
    const prefix = atLineStart ? '' : '\n'
    commit(value.slice(0, start) + prefix + text + pad + value.slice(end))
    placeCursor(el, start + prefix.length + text.length + pad.length)
  }

  function undo() {
    if (!past.length) return
    const previous = past[past.length - 1]
    setPast((p) => p.slice(0, -1))
    setFuture((f) => [value, ...f].slice(0, 50))
    onChange(previous)
  }

  function redo() {
    if (!future.length) return
    const next = future[0]
    setFuture((f) => f.slice(1))
    setPast((p) => [...p, value].slice(-50))
    onChange(next)
  }

  function applyKey(target: string) {
    const from = KEYS.slice(0, 12).indexOf(songKey.replace(/m$/, ''))
    const to = KEYS.slice(0, 12).indexOf(target)
    if (from < 0 || to < 0) return
    commit(transposeSheet(value, to - from, songKey))
  }

  function findText() {
    const term = query.trim().toLowerCase()
    const el = ref.current
    if (!term || !el) return
    const index = value.toLowerCase().indexOf(term, el.selectionStart + 1)
    const at = index >= 0 ? index : value.toLowerCase().indexOf(term)
    if (at < 0) return
    el.focus()
    el.setSelectionRange(at, at + term.length)
  }

  return <Card className="overflow-hidden">
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-2 px-3 py-2">
      <h2 className="mr-auto text-sm font-semibold">Editor e Pré-visualização</h2>
      <Button size="sm" variant="ghost" title="Desfazer" aria-label="Desfazer" disabled={!past.length} onClick={undo}><Undo2 size={14} /></Button>
      <Button size="sm" variant="ghost" title="Refazer" aria-label="Refazer" disabled={!future.length} onClick={redo}><Redo2 size={14} /></Button>
      {showSearch && <input aria-label="Buscar na cifra" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') findText() }}
        placeholder="Buscar..." className="field h-8 w-36 !py-1 text-xs" />}
      <Button size="sm" variant="ghost" onClick={() => setShowSearch((v) => !v)}><Search size={13} /> Buscar</Button>
    </div>

    <div className="grid gap-0 lg:grid-cols-2">
      <div className="border-b border-border lg:border-b-0 lg:border-r">
        <div className="border-b border-border bg-bg/60 px-3 py-2 text-xs font-semibold text-muted">EDITOR DE CIFRA</div>
        <div className="max-h-[280px] overflow-y-auto">
          <Collapsible title="Modelos e autocompletar" open={!!open.templates} onToggle={() => toggle('templates')}>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TEMPLATES).map(([name, text]) => (
                <Button key={name} size="sm" variant="secondary" onClick={() => commit(value ? `${value.trimEnd()}\n\n${text}` : text)}>{name}</Button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-muted">
              <input type="checkbox" checked={autoComplete} onChange={(e) => setAutoComplete(e.target.checked)} className="accent-accent" />
              Autocompletar acordes
            </label>
            <Button size="sm" variant="secondary" onClick={() => insert(`${harmonicField(songKey)[0]?.chord ?? 'C'} `)}><Sparkles size={13} /> Sugerir acorde</Button>
          </Collapsible>

          <Collapsible title="Trocar tom da cifra digitada" open={!!open.transpose} onToggle={() => toggle('transpose')}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted">Tom registrado: <strong className="text-zinc-200">{songKey}</strong></span>
              <select aria-label="Novo tom" value={newKey} onChange={(e) => setNewKey(e.target.value)} className="field h-8 w-24 !py-1 text-xs">
                {KEYS.slice(0, 12).map((k) => <option key={k}>{k}</option>)}
              </select>
              <Button size="sm" onClick={() => applyKey(newKey)}>Prévia e aplicar</Button>
              <Button size="sm" variant="secondary" onClick={() => applyKey(KEYS.slice(0, 12)[(KEYS.slice(0, 12).indexOf(newKey) + 11) % 12])}>−½ tom</Button>
              <Button size="sm" variant="secondary" onClick={() => applyKey(KEYS.slice(0, 12)[(KEYS.slice(0, 12).indexOf(newKey) + 1) % 12])}>+½ tom</Button>
            </div>
            <p className="text-[11px] text-muted">Muda os acordes escritos, não só a pré-visualização. A letra é preservada.</p>
          </Collapsible>

          <Collapsible title="Seções e marcadores" open={!!open.sections} onToggle={() => toggle('sections')}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Seções</p>
            <div className="flex flex-wrap gap-1.5">
              {SECTION_NAMES.map((name) => <Button key={name} size="sm" variant="secondary" className="!px-2 !py-1 !text-[11px]" onClick={() => insert(`[${name}]\n`)}>{name}</Button>)}
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Marcadores</p>
            <div className="flex flex-wrap gap-1.5">
              {MARKERS.map((m) => <Button key={m.label} size="sm" variant="ghost" className="!px-2 !py-1 !text-[11px]" onClick={() => insert(m.value)}>{m.label}</Button>)}
            </div>
          </Collapsible>

          <Collapsible title="Progressões prontas" open={!!open.progressions} onToggle={() => toggle('progressions')}>
            <div className="flex flex-wrap gap-1.5">
              {PROGRESSIONS.map((p) => <Button key={p} size="sm" variant="secondary" className="!px-2 !py-1 !text-[11px]" onClick={() => insert(`${p}\n`)}>{p}</Button>)}
            </div>
            <p className="text-[11px] text-muted">no tom B</p>
          </Collapsible>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-y border-border px-3 py-1.5 text-[11px] text-muted">
          <span className="flex items-center gap-1 text-accent"><Music2 size={12} /> {chordCount} acordes</span>
          <span className="flex items-center gap-1"><ListMusic size={12} /> {sectionCount} seções</span>
          <span className="flex items-center gap-1"><Hash size={12} /> {lyricLines} linhas de letra</span>
          <a href="/help" className="ml-auto text-accent hover:underline">Ver ajuda</a>
        </div>

        <textarea
          ref={ref}
          aria-label="Cifra"
          spellCheck={false}
          value={value}
          onChange={(e) => commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Tab') { e.preventDefault(); insert('  ') } }}
          placeholder={'[Verso 1]\n  C        G        Am      F\n  Escreva a letra aqui\n\n[Refrão]\n  F      C      G      C'}
          className="scrollbar h-[420px] w-full resize-y bg-bg p-3 font-mono text-accent outline-none placeholder:text-muted/50"
          style={{ fontSize: `${fontSize}px`, lineHeight: 1.7 }}
        />
        <div className="border-t border-border px-3 py-1.5 text-[11px] text-muted">
          Linhas: {lines.length} · únicos: {uniqueChords.join(', ') || '—'}
        </div>
      </div>

      <div className="relative">
        <div className="flex flex-wrap items-center gap-1 border-b border-border bg-bg/60 px-3 py-2 text-xs text-muted">
          <span className="mr-auto font-semibold">PRÉ-VISUALIZAÇÃO</span>
          <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-[11px]" onClick={() => setShowChords((v) => !v)}><EyeOff size={12} /> {showChords ? 'Ocultar acordes' : 'Mostrar acordes'}</Button>
          <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-[11px]" onClick={() => setFontSize((n) => Math.max(10, n - 1))}>A−</Button>
          <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-[11px]" onClick={() => setFontSize((n) => Math.min(28, n + 1))}>A+</Button>
          <Button size="sm" variant="ghost" title="Configurações da prévia" aria-label="Configurações da prévia" onClick={() => setSettingsOpen((v) => !v)}><Settings2 size={13} /></Button>
        </div>
        {settingsOpen && <div className="flex items-center gap-2 border-b border-border bg-surface-2 px-3 py-2 text-xs text-muted">
          <Type size={13} /> Fonte <input aria-label="Tamanho da fonte na prévia" type="range" min={10} max={28} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-32 accent-accent" /> {fontSize}px
          <HelpCircle size={13} /> Use A− e A+ para ajustar.
        </div>}
        <div className="relative">
          <ChordSheet
            ref={previewRef}
            content={value}
            showChords={showChords}
            ariaLabel="Prévia da cifra"
            className="scrollbar h-[548px] overflow-auto bg-bg p-3"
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
      </div>
    </div>
  </Card>
}
