import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowDown, ArrowUp, ChevronDown, ChevronRight, Clipboard, Copy, Eye, EyeOff,
  HelpCircle, ListPlus, Music2, Plus, Scissors, Settings2, Trash2, X,
} from 'lucide-react'
import ChordSheet from '../components/ChordSheet'
import { Button, Card, Field, Modal, Select, useToast } from '../components/ui'
import { KEYS } from '../lib/chords'
import {
  MAX_SLOTS, buildOutput, duplicatePiece, intervalBetween, makePiece, makeSlot,
  norm, outputRangeForPiece, pieceTranspose, previewLines, splitPieces, stepPiece, syncTitle,
  type MashupPiece, type MashupSlot, type MashupState,
} from '../lib/mashup'
import { store, useDb } from '../lib/store'
import type { Song } from '../lib/types'

const STORAGE_KEY = 'mrqCifrasMashup'

const emptyState = (): MashupState => ({
  slots: [], pieces: [], targetKey: 'G', title: 'Costura', titleManual: false, separator: '+',
})

function loadState(): MashupState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as MashupState
      if (Array.isArray(parsed.slots) && Array.isArray(parsed.pieces)) {
        return { ...emptyState(), ...parsed }
      }
    }
  } catch { /* estado novo */ }
  return emptyState()
}

function deltaLabel(semitones: number) {
  if (semitones === 0) return 'já no tom'
  return `${semitones > 0 ? '+' : ''}${semitones} st`
}

function badgeColor(name: string) {
  const n = name.toLowerCase()
  if (/refr/.test(n)) return { background: '#fb923c', color: '#1a1005' }
  if (/ponte|solo|interl/.test(n)) return { background: '#38bdf8', color: '#041018' }
  if (/final|outro|coda/.test(n)) return { background: '#3f3f46', color: '#e4e4e7' }
  return { background: '#00ff7f', color: '#062014' }
}

function ToolbarButton({ label, title, onClick, children }: {
  label?: string; title: string; onClick: () => void; children: React.ReactNode
}) {
  return <button type="button" aria-label={label ?? title} title={title} onClick={onClick}
    className="inline-flex h-8 items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 text-xs text-zinc-300 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white">
    {children}
  </button>
}

export default function Mashup() {
  const navigate = useNavigate()
  const toast = useToast()
  const db = useDb()
  const [state, setState] = useState<MashupState>(loadState)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [trimOpen, setTrimOpen] = useState<string | null>(null)
  const [hideChords, setHideChords] = useState(false)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) } catch { /* sem armazenamento */ }
  }, [state])

  useEffect(() => {
    if (selectedPieceId && !state.pieces.some((p) => p.id === selectedPieceId)) setSelectedPieceId(null)
  }, [state.pieces, selectedPieceId])

  const resultRef = useRef<HTMLDivElement | null>(null)
  const out = useMemo(() => buildOutput(state.pieces, state.targetKey), [state.pieces, state.targetKey])
  const lineCount = useMemo(() => out.content.split('\n').filter((l) => l.trim()).length, [out.content])
  const selectedIndex = state.pieces.findIndex((p) => p.id === selectedPieceId)
  const selectedPiece = selectedIndex >= 0 ? state.pieces[selectedIndex] : null
  const activeRange = useMemo(() => selectedPiece
    ? outputRangeForPiece(state.pieces, state.targetKey, selectedPiece.id)
    : null, [selectedPiece, state.targetKey, state.pieces])

  useEffect(() => {
    if (!activeRange) return
    const container = resultRef.current
    const node = container?.querySelector<HTMLElement>('[data-active-part="true"]')
    if (!container || !node) return
    container.scrollTop = node.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 8
  }, [activeRange, out.content, hideChords])

  function patch(next: Partial<MashupState>) { setState((s) => ({ ...s, ...next })) }

  function addSlot(songId: string) {
    if (state.slots.length >= MAX_SLOTS) {
      toast('error', `Máximo de ${MAX_SLOTS} cifras na mesa.`)
      return
    }
    const song = db.songs.find((s) => s.id === songId)
    if (!song) return
    if (state.slots.some((s) => s.songId === songId)) {
      toast('info', 'Essa cifra já está na mesa.')
      return
    }
    const slot = makeSlot(song)
    const slots = [...state.slots, slot]
    patch({
      slots,
      targetKey: state.targetKey || slot.key || 'G',
      title: syncTitle(slots, state.separator, state.titleManual, state.title),
    })
    setPickerOpen(false)
    setPickerQuery('')
  }

  function removeSlot(id: string) {
    const slots = state.slots.filter((s) => s.id !== id)
    patch({
      slots,
      pieces: state.pieces.filter((p) => p.slotId !== id),
      title: syncTitle(slots, state.separator, state.titleManual, state.title),
    })
  }

  function addPiece(slotId: string, index: number, at = state.pieces.length) {
    const slot = state.slots.find((s) => s.id === slotId)
    if (!slot) return
    const source = splitPieces(slot.content)[index]
    if (!source) return
    const piece = makePiece(slot, source)
    const pieces = [...state.pieces]
    pieces.splice(Math.max(0, Math.min(at, pieces.length)), 0, piece)
    patch({ pieces })
    setSelectedPieceId(piece.id)
  }

  function addAll(slotId: string) {
    const slot = state.slots.find((s) => s.id === slotId)
    if (!slot) return
    const added = splitPieces(slot.content).map((p) => makePiece(slot, p))
    const pieces = [...state.pieces, ...added]
    patch({ pieces })
    if (added[0]) setSelectedPieceId(added[0].id)
    toast('success', `Trechos de ${slot.title} adicionados à costura.`)
  }

  function addFirstChorus() {
    for (const slot of state.slots) {
      const parts = splitPieces(slot.content)
      const index = parts.findIndex((p) => /refr/i.test(p.name))
      if (index >= 0) { addPiece(slot.id, index); return }
    }
    if (state.slots[0]) addPiece(state.slots[0].id, 0)
  }

  function updatePiece(id: string, fn: (p: MashupPiece) => MashupPiece) {
    patch({ pieces: state.pieces.map((p) => (p.id === id ? fn(p) : p)) })
  }

  function movePiece(id: string, toIndex: number) {
    const from = state.pieces.findIndex((p) => p.id === id)
    if (from < 0) return
    const pieces = [...state.pieces]
    const [item] = pieces.splice(from, 1)
    pieces.splice(Math.max(0, Math.min(toIndex, pieces.length)), 0, item)
    patch({ pieces })
    setDropIndex(null)
  }

  function step(id: string, side: 'from' | 'to', direction: -1 | 1) {
    updatePiece(id, (p) => stepPiece(p, state.slots, side, direction))
  }

  function saveSong(content: string, title: string, artist: string, genre: string) {
    const song = store.addSong({
      title: title.trim() || 'Costura',
      artist,
      key: state.targetKey,
      genre,
      type: 'medley',
      status: 'ready',
      timeSignature: '4/4',
      content,
    })
    if (song) {
      toast('success', 'Costura aberta no editor de cifras.')
      navigate(`/newsong?id=${song.id}`)
    } else {
      toast('error', 'Não foi possível salvar. Verifique o espaço de armazenamento.')
    }
  }

  function sendToEditor() {
    if (!state.pieces.length) { toast('error', 'Adicione trechos à costura primeiro.'); return }
    const artists = [...new Set(state.slots.map((s) => s.artist).filter(Boolean))].slice(0, 3)
    saveSong(buildOutput(state.pieces, state.targetKey, true).content, state.title, artists.join(' feat. '), 'Medley')
  }

  function saveAsSong() {
    if (!state.pieces.length) { toast('error', 'Adicione trechos à costura primeiro.'); return }
    const artists = [...new Set(state.slots.map((s) => s.artist).filter(Boolean))]
    saveSong(out.content, state.title, artists.join(' · '), 'Medley')
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(buildOutput(state.pieces, state.targetKey, true).content)
      toast('success', 'Costura copiada com as origens dos trechos.')
    } catch {
      toast('error', 'Não foi possível copiar neste navegador.')
    }
  }

  function clearAll() {
    if (!window.confirm('Limpar a mesa, os trechos e o título da costura?')) return
    setState(emptyState())
  }

  const filteredSongs = db.songs
    .filter((s) => !state.slots.some((slot) => slot.songId === s.id))
    .filter((s) => !pickerQuery || norm(`${s.title} ${s.artist} ${s.key}`).includes(norm(pickerQuery)))
    .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'))

  const trimPiece = state.pieces.find((p) => p.id === trimOpen)
  const trimLines = trimPiece
    ? (state.slots.find((s) => s.id === trimPiece.slotId)?.content || trimPiece.text).split('\n')
    : []

  return <div className="min-h-screen bg-[#0b0e14] text-zinc-100">
    <div className="sticky top-0 z-30 border-b border-white/10 bg-[#0b0e14]/95 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300"><Scissors size={19} /></span>
          <div>
            <h1 className="text-base font-bold">Mesa de Retalhos</h1>
            <p className="text-[11px] text-zinc-500">Arraste trechos de 3 ou mais cifras — tudo entra no mesmo tom automaticamente.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ToolbarButton title="Como funciona" onClick={() => setHelpOpen(true)}><HelpCircle size={14} /> Como funciona</ToolbarButton>
          <ToolbarButton title="Fechar" onClick={() => navigate(-1)}><X size={14} /> Fechar</ToolbarButton>
        </div>
      </div>
    </div>

    <div className="mx-auto max-w-[1600px] px-4 py-3">
      <div className="mb-3 flex flex-wrap items-end gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
        <div className="min-w-[240px] flex-1">
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-500" htmlFor="mashupTitle">Nome da costura</label>
          <input id="mashupTitle" value={state.title} onChange={(e) => patch({ title: e.target.value, titleManual: true })}
            className="w-full rounded-md border border-white/10 bg-black/30 px-2.5 py-1.5 text-sm text-white outline-none focus:border-emerald-400/50" />
          <p className="mt-1 text-[10px] text-zinc-500">
            {state.titleManual ? 'Manual · use “Usar títulos” para regenerar' : 'Automático · títulos da coluna Costura'}
          </p>
        </div>
        <ToolbarButton title="Usar títulos" onClick={() => patch({ title: syncTitle(state.slots, state.separator, false, ''), titleManual: false })}>Usar títulos</ToolbarButton>
        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-500" htmlFor="mashupKey">Tom final</label>
          <Select id="mashupKey" value={state.targetKey} onChange={(e) => patch({ targetKey: e.target.value })} className="w-28">
            {KEYS.map((k, i) => <option key={`${k}-${i}`} value={k}>{k}</option>)}
          </Select>
        </div>
        <div>
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Transportar</span>
          <div className="flex flex-wrap items-center gap-1">
            {[-2, -1, 1, 2].map((stepValue) => {
              const index = KEYS.indexOf(state.targetKey)
              const target = KEYS[index + stepValue]
              return <ToolbarButton key={stepValue} title={`${stepValue > 0 ? '+' : ''}${stepValue} tom${Math.abs(stepValue) > 1 ? 's' : ''}`}
                onClick={() => target && patch({ targetKey: target })}>{stepValue > 0 ? `+${stepValue}` : stepValue}</ToolbarButton>
            })}
            <ToolbarButton title="Adicionar cifra" onClick={() => setPickerOpen(true)}><Plus size={13} /> cifra</ToolbarButton>
            <ToolbarButton title="Configurações do título" onClick={() => setSettingsOpen(true)}><Settings2 size={14} /></ToolbarButton>
            <ToolbarButton title="Limpar a mesa" onClick={clearAll}><Trash2 size={13} /> Limpar</ToolbarButton>
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {/* 1 · CIFRAS NA MESA */}
        <section className="rounded-xl border border-white/10 bg-[#11151d] p-3">
          <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300"><span className="text-emerald-400">1 ·</span> Cifras na mesa</h2>
          <div className="space-y-2">
            {state.slots.map((slot) => {
              const semis = intervalBetween(slot.key, state.targetKey)
              return <div key={slot.id} className="rounded-lg border border-white/10 bg-black/25 p-2">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{slot.title}</p>
                    <p className="truncate text-[11px] text-zinc-500">{slot.artist || 'sem artista'} · tom {slot.key}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${semis === 0 ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/10 text-zinc-300'}`}>{deltaLabel(semis)}</span>
                    <button type="button" aria-label={`Remover ${slot.title}`} title="Remover cifra" onClick={() => removeSlot(slot.id)} className="rounded p-0.5 text-zinc-500 hover:bg-white/10 hover:text-white"><X size={13} /></button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {splitPieces(slot.content).map((piece, index) => <button key={`${piece.name}-${index}`} type="button" draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'chip', slotId: slot.id, index }))}
                    title={`Arrastar ${piece.name} para a costura`}
                    onClick={() => addPiece(slot.id, index)}
                    className="group flex max-w-full flex-col items-start rounded-md border border-white/10 bg-white/5 px-2 py-1 text-left transition-colors hover:border-emerald-400/40 hover:bg-emerald-400/10">
                    <span className="flex items-center gap-1 text-[10px] font-bold" style={badgeColor(piece.name)}>
                      <span className="text-zinc-500">⠿</span>{piece.name}
                    </span>
                    {previewLines(piece.text, 2).map((line, i) => <span key={i} className="max-w-[170px] truncate text-[10px] text-zinc-500">{line}</span>)}
                  </button>)}
                </div>
                <div className="mt-2 flex gap-1">
                  <ToolbarButton title="Adicionar todos os trechos" onClick={() => addAll(slot.id)}><Plus size={12} /> Adicionar todos</ToolbarButton>
                  <ToolbarButton title="Adicionar primeiro refrão" onClick={addFirstChorus}>Refrão primeiro</ToolbarButton>
                </div>
              </div>
            })}
            {!state.slots.length && <p className="rounded-lg border border-dashed border-white/10 py-8 text-center text-xs text-zinc-500">Adicione cifras para começar a costura.</p>}
          </div>
          <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={() => setPickerOpen(true)}><ListPlus size={14} /> Adicionar cifra</Button>
        </section>

        {/* 2 · COSTURA */}
        <section className="rounded-xl border border-white/10 bg-[#11151d] p-3">
          <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300"><span className="text-emerald-400">2 ·</span> Costura</h2>
          <ol className="space-y-2">
            {state.pieces.map((piece, index) => {
              const transposed = pieceTranspose(piece, state.targetKey)
              const selected = selectedPieceId === piece.id
              return <li key={piece.id} draggable
                role="button" tabIndex={0} aria-current={selected ? 'true' : undefined}
                title="Ver este trecho no resultado"
                onClick={() => setSelectedPieceId(piece.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedPieceId(piece.id) } }}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'piece', id: piece.id }))}
                onDragOver={(e) => { e.preventDefault(); setDropIndex(index) }}
                onDrop={(e) => {
                  e.preventDefault()
                  const raw = e.dataTransfer.getData('text/plain')
                  try {
                    const data = JSON.parse(raw) as { kind: string; id?: string; slotId?: string; index?: number }
                    if (data.kind === 'piece' && data.id) movePiece(data.id, index)
                    if (data.kind === 'chip' && data.slotId !== undefined) addPiece(data.slotId, data.index ?? 0, index)
                  } catch { /* soltura inválida */ }
                  setDropIndex(null)
                }}
                className={`cursor-pointer rounded-lg border p-2 transition-colors ${selected ? 'border-emerald-400/70 bg-emerald-400/[0.07] ring-1 ring-emerald-400/40' : dropIndex === index ? 'border-emerald-400/60 bg-black/25' : 'border-white/10 bg-black/25 hover:border-white/25'} ${piece.includeInOutput ? '' : 'opacity-45'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded px-1.5 py-0.5 text-[10px] font-bold" style={badgeColor(piece.section)}>{piece.label}</span>
                  <span className="truncate text-[10px] text-zinc-500">{selected && <b className="mr-1 text-emerald-300">Editando ·</b>}{piece.fromTitle} · {piece.fromKey} → {state.targetKey} <b className="text-zinc-300">{deltaLabel(transposed.semitones)}</b></span>
                </div>
                <p className="my-1 truncate text-[11px] text-zinc-400">{previewLines(piece.text, 1)[0]}</p>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] text-zinc-500">início</span>
                  <ToolbarButton label="Diminuir início" title="Diminuir início" onClick={() => step(piece.id, 'from', -1)}>−</ToolbarButton>
                  <ToolbarButton label="Aumentar início" title="Aumentar início" onClick={() => step(piece.id, 'from', 1)}>+</ToolbarButton>
                  <span className="text-[10px] text-zinc-500">fim</span>
                  <ToolbarButton label="Diminuir fim" title="Diminuir fim" onClick={() => step(piece.id, 'to', -1)}>−</ToolbarButton>
                  <ToolbarButton label="Aumentar fim" title="Aumentar fim" onClick={() => step(piece.id, 'to', 1)}>+</ToolbarButton>
                  <ToolbarButton title="Ajustar recorte" onClick={() => setTrimOpen(piece.id)}>{piece.to - piece.from + 1} linha(s) · ajustar</ToolbarButton>
                </div>
                <div className="mt-1 flex gap-1">
                  <ToolbarButton label="Mover para cima" title="Mover para cima" onClick={() => movePiece(piece.id, index - 1)}><ArrowUp size={13} /></ToolbarButton>
                  <ToolbarButton label="Mover para baixo" title="Mover para baixo" onClick={() => movePiece(piece.id, index + 1)}><ArrowDown size={13} /></ToolbarButton>
                  <ToolbarButton label="Duplicar trecho" title="Duplicar trecho" onClick={() => patch({ pieces: [...state.pieces, duplicatePiece(piece)] })}><Copy size={13} /></ToolbarButton>
                  <ToolbarButton label={piece.includeInOutput ? 'Esconder do resultado' : 'Mostrar no resultado'} title="Incluir ou remover do resultado"
                    onClick={() => updatePiece(piece.id, (p) => ({ ...p, includeInOutput: !p.includeInOutput }))}>
                    {piece.includeInOutput ? <Eye size={13} /> : <EyeOff size={13} />}
                  </ToolbarButton>
                  <ToolbarButton label="Remover trecho" title="Remover trecho" onClick={() => patch({ pieces: state.pieces.filter((p) => p.id !== piece.id) })}><X size={13} /></ToolbarButton>
                </div>
              </li>
            })}
          </ol>
          {!state.pieces.length && <p className="rounded-lg border border-dashed border-white/10 py-8 text-center text-xs text-zinc-500">Arraste trechos da coluna 1 para cá.</p>}
          <p className="mt-2 text-[10px] text-zinc-500">Repetições livres · cada adição cria uma cópia independente.</p>
          <div className="mt-3 flex flex-wrap gap-1">
            <ToolbarButton title="Prévia da costura" onClick={() => setHelpOpen(true)}><Eye size={13} /> Prévia</ToolbarButton>
            <ToolbarButton title="Enviar para o editor" onClick={sendToEditor}>↗ Enviar para o editor</ToolbarButton>
            <Button size="sm" variant="primary" onClick={saveAsSong}><Clipboard size={13} /> Salvar como cifra</Button>
          </div>
        </section>

        {/* 3 · RESULTADO */}
        <section className="rounded-xl border border-white/10 bg-[#11151d] p-3">
          <h2 className="mb-1 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
            <span><span className="text-emerald-400">3 ·</span> Resultado</span>
            <span className="text-[10px] font-medium normal-case text-emerald-300">já no tom {state.targetKey}</span>
          </h2>
          {activeRange && selectedPiece && <div className="mb-2 flex items-center justify-between gap-2 rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-1">
            <span className="min-w-0 truncate text-[11px] text-emerald-200">
              Trecho {selectedIndex + 1} de {state.pieces.length} · <b>{selectedPiece.label}</b> · {selectedPiece.fromTitle}
            </span>
            <ToolbarButton title="Ver a costura completa" onClick={() => setSelectedPieceId(null)}>Ver tudo</ToolbarButton>
          </div>}
          <div className="mb-2 flex justify-end">
            <ToolbarButton title="Ocultar ou mostrar acordes" onClick={() => setHideChords((v) => !v)}>
              {hideChords ? <EyeOff size={13} /> : <Eye size={13} />} {hideChords ? 'Mostrar acordes' : 'Ocultar acordes'}
            </ToolbarButton>
          </div>
          <div ref={resultRef} className="max-h-[70vh] overflow-auto rounded-lg border border-white/5 bg-black/30 p-3">
            {out.content ? <ChordSheet content={out.content}
              ariaLabel="Resultado da costura" showChords={!hideChords}
              activeRange={activeRange ?? undefined}
              className="stage-sheet" style={{ fontSize: 13, lineHeight: 1.6 }} /> :
              <p className="py-10 text-center text-xs text-zinc-500">O resultado aparece aqui.</p>}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <ToolbarButton title="Copiar costura" onClick={() => void copyResult()}><Copy size={13} /> Copiar</ToolbarButton>
            <span className="text-[10px] text-zinc-500">{out.count} trecho(s) · {lineCount} linhas</span>
          </div>
        </section>
      </div>
    </div>

    <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Escolher cifra para a mesa" wide>
      <Field label="Buscar por título, artista ou tom" autoFocus value={pickerQuery}
        onChange={(e) => setPickerQuery(e.target.value)} placeholder="Buscar por título, artista ou tom…" />
      <p className="my-2 text-xs text-muted">{filteredSongs.length} de {db.songs.length} cifras</p>
      <div className="max-h-[50vh] space-y-1 overflow-auto">
        {filteredSongs.map((song) => <button key={song.id} type="button" onClick={() => addSlot(song.id)}
          className="flex w-full items-center gap-3 rounded-md border border-border bg-surface px-3 py-2 text-left transition-colors hover:border-accent/50 hover:bg-surface-2">
          <span className="min-w-0 flex-1"><b className="block truncate text-sm">{song.title}</b><span className="block truncate text-xs text-muted">{song.artist || 'sem artista'}</span></span>
          <em className="text-xs not-italic text-accent">{song.key}</em>
        </button>)}
        {!filteredSongs.length && <p className="py-6 text-center text-sm text-muted">Nenhuma cifra encontrada.</p>}
      </div>
    </Modal>

    <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Configurações do título">
      <p className="mb-3 text-sm text-muted">Escolha o separador usado quando o título é automático.</p>
      <div className="flex gap-2">
        {['+', '/'].map((sep) => <Button key={sep} size="sm" variant={state.separator === sep ? 'primary' : 'secondary'}
          onClick={() => {
            patch({ separator: sep as '+' | '/', title: syncTitle(state.slots, sep as '+' | '/', false, '') })
            setSettingsOpen(false)
          }}>{sep}</Button>)}
      </div>
    </Modal>

    <Modal open={!!trimPiece} onClose={() => setTrimOpen(null)} title={`Ajustar recorte · ${trimPiece?.label ?? ''}`} wide>
      {trimPiece && <>
        <p className="mb-2 text-xs text-muted">Clique no primeiro e no último verso para definir o trecho.</p>
        <div className="max-h-[50vh] space-y-0.5 overflow-auto rounded-md border border-border bg-bg p-2">
          {trimLines.map((line, index) => <button key={index} type="button"
            onClick={() => {
              const isStart = index < trimPiece.from || (index === trimPiece.from && trimPiece.to === trimPiece.from)
              updatePiece(trimPiece.id, (p) => isStart
                ? { ...p, from: index, to: Math.max(index, p.to) }
                : { ...p, from: Math.min(p.from, index), to: index })
            }}
            className={`flex w-full gap-2 rounded px-2 py-1 text-left font-mono text-xs ${index >= trimPiece.from && index <= trimPiece.to ? 'bg-accent/15 text-accent' : 'text-muted hover:bg-white/5'}`}>
            <span className="w-7 shrink-0 text-right text-[10px] opacity-50">{index + 1}</span>
            <span className="whitespace-pre-wrap">{line || '—'}</span>
          </button>)}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => step(trimPiece.id, 'from', -1)}>ini −1</Button>
          <Button size="sm" variant="secondary" onClick={() => step(trimPiece.id, 'from', 1)}>ini +1</Button>
          <Button size="sm" variant="secondary" onClick={() => step(trimPiece.id, 'to', -1)}>fim −1</Button>
          <Button size="sm" variant="secondary" onClick={() => step(trimPiece.id, 'to', 1)}>fim +1</Button>
          <Button size="sm" variant="secondary" onClick={() => updatePiece(trimPiece.id, (p) => ({ ...p, from: p.originalFrom, to: p.originalTo }))}>seção inteira</Button>
          <Button size="sm" variant="primary" onClick={() => setTrimOpen(null)}>Pronto</Button>
        </div>
      </>}
    </Modal>

    <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Como funciona a Mesa de Retalhos" wide>
      <div className="space-y-2 text-sm text-muted">
        <p><b className="text-white">1. Cifras na mesa:</b> adicione até {MAX_SLOTS} cifras. Cada trecho/capítulo vira um retalho arrastável.</p>
        <p><b className="text-white">2. Costura:</b> arraste os retalhos para a ordem que quiser. Repita quantas vezes quiser — cada adição é uma cópia independente, com início/fim ajustáveis.</p>
        <p><b className="text-white">3. Resultado:</b> tudo é transposto automaticamente para o tom final; a letra é preservada e o acorde acompanha a mudança de tom.</p>
        <p>Use <b className="text-white">Salvar como cifra</b> para guardar no acervo ou <b className="text-white">Enviar para o editor</b> para continuar editando. A mesa fica salva neste dispositivo.</p>
      </div>
      <div className="mt-4 max-h-[40vh] overflow-auto rounded-md border border-border bg-bg p-3">
        <ChordSheet content={out.content || '(sem trechos)'} showChords={!hideChords} ariaLabel="Prévia da costura" />
      </div>
    </Modal>
  </div>
}
