import { useMemo, useRef } from 'react'
import { Braces, Hash, ListOrdered, Music2, Type } from 'lucide-react'
import { CHORD_RE, parseSheet, renderChordLine } from '../lib/chords'
import { Button, Card } from './ui'

const SECTIONS = ['Intro', 'Verso 1', 'Verso 2', 'Pré-refrão', 'Refrão', 'Ponte', 'Solo', 'Final']
const CHORDS = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Am', 'Dm', 'Em', 'Fm', 'Gm', 'C7', 'F7', 'G7', 'A7', 'Cmaj7', 'Fmaj7', 'Gmaj7', 'Dmaj7', 'Asus4', 'Dsus4', 'Esus4', 'Bm7', 'F#m7', 'Cadd9', 'G/B', 'D/F#']

export default function SongEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const lines = useMemo(() => parseSheet(value), [value])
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

  return <div className="grid gap-4 lg:grid-cols-2">
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 border-b border-border bg-surface-2 px-2 py-2">
        <span className="mr-1 flex items-center gap-1 text-xs font-semibold text-muted"><Type size={13} /> Seções</span>
        {SECTIONS.map((s) => <Button key={s} size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => insert(`[${s}]`, '\n')}>[{s}]</Button>)}
        <span className="mx-1 h-5 w-px bg-border" />
        <span className="mr-1 flex items-center gap-1 text-xs font-semibold text-muted"><Music2 size={13} /> Acordes</span>
        <select className="field !w-auto !py-1 !text-xs" aria-label="Inserir acorde" defaultValue=""
          onChange={(e) => { if (e.target.value) insert(e.target.value, ' '); e.target.value = '' }}>
          <option value="">Inserir…</option>
          {CHORDS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => insert('  ', '')} title="Recuo"><Braces size={13} /> Recuo</Button>
        <Button size="sm" variant="ghost" className="!px-2 !py-1 !text-xs" onClick={() => insert('# ', '')} title="Marcador"># Marcador</Button>
      </div>
      <textarea ref={ref} aria-label="Cifra" spellCheck={false} value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Tab') { e.preventDefault(); insert('  ') } }}
        placeholder={'[Verso 1]\n  C        G        Am      F\n  Escreva a letra aqui alinhada aos acordes\n\n[Refrão]\n  F      C      G      Am\n  ...'}
        className="scrollbar h-[520px] w-full resize-y bg-bg p-4 font-mono text-sm leading-6 text-text outline-none placeholder:text-muted/50" />
      <div className="flex flex-wrap gap-4 border-t border-border px-4 py-2 text-xs text-muted">
        <span className="flex items-center gap-1"><Hash size={12} /> {lines.length} linhas</span>
        <span className="flex items-center gap-1"><Music2 size={12} /> {chordCount} acordes</span>
        <span className="flex items-center gap-1"><ListOrdered size={12} /> {sectionCount} seções</span>
      </div>
    </Card>
    <Card className="overflow-hidden">
      <div className="border-b border-border bg-surface-2 px-4 py-2 text-xs font-semibold text-muted">PREVIEW EM TEMPO REAL</div>
      <div className="scrollbar h-[520px] overflow-auto bg-bg p-4 chord-sheet" aria-label="Prévia da cifra">
        {lines.map((line, i) => line.kind === 'chord'
          ? <div key={i}>{renderChordLine(line.text)}</div>
          : <div key={i} className={line.kind === 'section' ? 'mt-3 font-semibold text-info' : line.kind === 'blank' ? 'h-3' : ''}>{line.text || '\u00a0'}</div>)}
      </div>
    </Card>
  </div>
}
