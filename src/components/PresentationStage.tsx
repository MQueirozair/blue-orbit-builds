import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Bluetooth, ChevronLeft, ChevronRight, EyeOff, FileText, Gauge, LayoutGrid, LayoutList, ListMusic,
  Minus, Music, Pause, Play, Plus, Repeat, RotateCcw, Search, Video, X, ZoomIn,
} from 'lucide-react'
import ChordSheet from './ChordSheet'
import { CHORD_RE, KEYS, keyName, parseSheet, transposeChord, transposeSheet } from '../lib/chords'
import { useSettings } from '../lib/settings'
import { SHEET_COLORS } from '../lib/sheetRender'
import { openFloatingVideo } from '../lib/video'
import { scrollDelay } from '../lib/autoScroll'
import { connectMidiPedal, pedalStatus, type PedalStatus } from '../lib/stagePedal'
import type { Song } from '../lib/types'

export type StageSong = { title: string; artist?: string; key: string; bpm?: number; notes?: string; setup?: string }

type Props = {
  song: Song
  title: string
  index: number
  total: number
  songs: StageSong[]
  baseTranspose?: number
  onPrev: () => void
  onNext: () => void
  onSelect: (index: number) => void
  onExit: () => void
}

type StageSection = { name: string; line: number; occurrence: number }

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11]
const MAJOR_QUALITIES = ['', 'm', 'm', '', '', 'm', 'dim']
const ROMAN = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']

const SEMITONES: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
}
const DEGREES = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII']

function degreeOf(token: string, tonic: number): string {
  const match = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(token)
  if (!match) return token
  const [, root, rawSuffix = '', bass] = match
  const semi = SEMITONES[root]
  if (semi === undefined) return token
  let degree = DEGREES[(semi - tonic + 12) % 12]
  if (/dim|°/i.test(rawSuffix)) degree = `${degree.toLowerCase()}°`
  else if (/^m(?!aj)/.test(rawSuffix)) degree = degree.toLowerCase()
  if (!bass) return degree
  const bassSemi = SEMITONES[bass]
  if (bassSemi === undefined) return `${degree}/${bass}`
  return `${degree}/${DEGREES[(bassSemi - tonic + 12) % 12]}`
}

export function chordsToDegrees(line: string, key: string): string {
  const tonic = SEMITONES[key.replace(/m$/, '')]
  if (tonic === undefined) return line
  return line.replace(CHORD_RE, (token) => degreeOf(token, tonic))
}

function shortCode(name: string, occurrence: number) {
  const n = name.toLowerCase()
  if (n.includes('intro')) return 'INT'
  if (n.includes('refr') && (n.includes('pré') || n.includes('pre'))) return `PR${occurrence}`
  if (n.includes('refr')) return `REF${occurrence}`
  if (n.includes('verso')) return `V${occurrence}`
  if (n.includes('solo')) return 'SOL'
  if (n.includes('final')) return 'FIN'
  if (n.includes('ponte')) return 'PON'
  if (n.includes('instrumental')) return 'INS'
  return name.slice(0, 3).toUpperCase()
}

function sectionColor(name: string) {
  const n = name.toLowerCase()
  if (n.includes('intro')) return 'rgba(16,120,84,.9)'
  if (n.includes('solo') || n.includes('final')) return 'rgba(26,64,52,.85)'
  if (n.includes('verso')) return 'rgba(31,49,80,.85)'
  if (n.includes('refr')) return 'rgba(86,35,58,.85)'
  return 'rgba(31,111,168,.85)'
}

function stageSections(content: string): StageSection[] {
  const counts = new Map<string, number>()
  const out: StageSection[] = []
  content.split('\n').forEach((raw, line) => {
    const match = /^\[(.+)\]$/.exec(raw.trim())
    if (!match) return
    const name = match[1].trim()
    const occurrence = (counts.get(name) ?? 0) + 1
    counts.set(name, occurrence)
    out.push({ name, line, occurrence })
  })
  return out
}

function fieldChords(key: string) {
  const root = key.replace(/m$/, '')
  return MAJOR_STEPS.map((step, i) => ({
    degree: ROMAN[i],
    chord: transposeChord(root, step) + MAJOR_QUALITIES[i],
  }))
}

function ToolButton({ label, title, onClick, disabled, active, children }: {
  label?: string; title: string; onClick?: () => void; disabled?: boolean; active?: boolean; children: ReactNode
}) {
  return <button type="button" aria-label={label ?? title} title={title} disabled={disabled} onClick={onClick}
    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${active
      ? 'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/30'
      : 'text-zinc-300 hover:bg-white/10 hover:text-white'} disabled:cursor-not-allowed disabled:opacity-30`}>
    {children}
  </button>
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-white/10" />
}

export default function PresentationStage({
  song, title, index, total, songs, baseTranspose = 0, onPrev, onNext, onSelect, onExit,
}: Props) {
  const settings = useSettings()
  const [fontSizeOffset, setFontSizeOffset] = useState(0)
  const [chordScale, setChordScale] = useState(false)
  const [transpose, setTranspose] = useState(0)
  const [activeLine, setActiveLine] = useState<number | null>(null)
  const [showChords, setShowChords] = useState(false)
  const [showField, setShowField] = useState(false)
  const [showDegrees, setShowDegrees] = useState(false)
  const [showLoop, setShowLoop] = useState(false)
  const [tomOpen, setTomOpen] = useState(false)
  const [setlistOpen, setSetlistOpen] = useState(false)
  const [partsOpen, setPartsOpen] = useState(true)
  // Orientação do painel de partes: linha (horizontal) ou coluna (vertical).
  const [partsOrientation, setPartsOrientation] = useState<'row' | 'col'>('col')
  const orientationInitialized = useRef(false)
  const [zoomLocked, setZoomLocked] = useState(true)
  const [autoScroll, setAutoScroll] = useState(false)
  const [scrollSpeed, setScrollSpeed] = useState(3)
  const [pedal, setPedal] = useState<PedalStatus>(() => pedalStatus())
  const sheetRef = useRef<HTMLDivElement | null>(null)

  // Telas pequenas abrem com o palco limpo: painel de partes recolhido, fonte legível e mais área para a cifra.
  const [isPhone, setIsPhone] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(max-width: 639px)')
    const sync = () => {
      setIsPhone(query.matches)
      if (query.matches) setPartsOpen(false)
    }
    sync()
    query.addEventListener?.('change', sync)
    return () => query.removeEventListener?.('change', sync)
  }, [])

  // Altura mínima segura: usa viewport height menos a barra do Android
  // Evita tela preta quando o teclado abre ou a address bar do mobile some
  const safeMinHeight = typeof window !== 'undefined'
    ? 'calc(100vh - env(safe-area-inset-bottom) - 64px)'
    : 'calc(100vh - 64px)'

  const semitones = baseTranspose + transpose
  const currentKey = keyName(song.key, semitones)
  const content = transposeSheet(song.content, semitones, song.key)
  const sections = stageSections(content)
  const activeSection = sections.findIndex((section) => section.line === activeLine)
  const activeEnd = activeSection >= 0
    ? (sections[activeSection + 1]?.line ?? content.split('\n').length) - 1
    : null
  const usedChords = [...new Set(parseSheet(content).flatMap((line) => line.chords))]
  const field = fieldChords(currentKey)
  // No celular a cifra nunca fica minúscula: piso de 17px mesmo se a preferência salva for menor.
  const baseFontSize = isPhone ? Math.max(17, settings.fontSize) : settings.fontSize
  const fontSize = Math.min(40, Math.max(isPhone ? 17 : 12, baseFontSize + fontSizeOffset))
  const lineHeight = settings.lineSpacing === 'compact' ? 1.2 : settings.lineSpacing === 'relaxed' ? 1.9 : 1.5
  const fontFamily = settings.fontFamily === 'mono'
    ? 'ui-monospace, SFMono-Regular, monospace'
    : settings.fontFamily === 'serif' ? 'Georgia, serif' : undefined

  useEffect(() => {
    if (!autoScroll) return
    const id = window.setInterval(() => window.scrollBy(0, 1), scrollDelay(scrollSpeed))
    return () => window.clearInterval(id)
  }, [autoScroll, scrollSpeed])

  useEffect(() => {
    setActiveLine(null)
    setTranspose(0)
    setFontSizeOffset(0)
  }, [song.id])

  function selectSection(section: StageSection) {
    setActiveLine(section.line)
    const target = sheetRef.current?.querySelector<HTMLElement>(`[data-sheet-line="${section.line}"]`)
    target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  async function conectarPedal() {
    setPedal('connecting')
    setPedal(await connectMidiPedal())
  }

  function reset() {
    setFontSizeOffset(0)
    setTranspose(0)
    setActiveLine(null)
    setAutoScroll(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const currentRoot = currentKey.replace(/m$/, '')
  const rootIndex = KEYS.slice(0, 12).indexOf(currentRoot)

  function pickKey(next: string) {
    const nextIndex = KEYS.slice(0, 12).indexOf(next)
    if (rootIndex < 0 || nextIndex < 0) return
    setTranspose((t) => t + nextIndex - rootIndex)
  }

  return <div className="relative min-h-screen select-none bg-[#0B0E14] text-white">
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-2 pt-2">
      <div aria-label="Barra de ferramentas da apresentação" role="toolbar"
        className="stage-controls pointer-events-auto hidden max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl border border-white/10 bg-zinc-950/80 px-1.5 py-1.5 shadow-[0_14px_40px_-18px_rgba(0,0,0,.9)] backdrop-blur-xl sm:flex [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ToolButton label="Sair da apresentação" title="Sair da apresentação" onClick={onExit}><X size={18} /></ToolButton>
        <ToolButton label="Setlist rápido" title="Abrir o setlist do repertório" onClick={() => setSetlistOpen(true)}><ListMusic size={18} className="text-emerald-400" /></ToolButton>

        <Divider />

        <ToolButton label="Música anterior" title="Música anterior" onClick={onPrev} disabled={index === 0}><ChevronLeft size={20} /></ToolButton>
        <ToolButton label="Rolagem automática" title={autoScroll ? 'Parar rolagem automática' : 'Iniciar rolagem automática'} onClick={() => setAutoScroll((v) => !v)} active={autoScroll}>
          {autoScroll ? <Pause size={18} /> : <Play size={18} />}
        </ToolButton>
        <ToolButton label="Próxima música" title="Próxima música" onClick={onNext}><ChevronRight size={20} /></ToolButton>

        <Divider />

        <ToolButton label="Mostrar ou ocultar partes da música" title="Mostrar ou ocultar as partes da música" onClick={() => setPartsOpen((v) => !v)} active={partsOpen}><LayoutGrid size={18} /></ToolButton>
        <ToolButton label="Orientar partes" title={partsOrientation === 'row' ? 'Partes na vertical' : 'Partes na horizontal'} onClick={() => setPartsOrientation((o) => (o === 'row' ? 'col' : 'row'))}>{partsOrientation === 'row' ? <LayoutList size={18} /> : <LayoutGrid size={18} />}</ToolButton>
        <ToolButton label="Ajustar tom" title="Tom e afinação" onClick={() => setTomOpen((v) => !v)} active={tomOpen}><Gauge size={18} /></ToolButton>
        <ToolButton label="Diminuir tom" title="Diminuir meio tom" onClick={() => setTranspose((n) => n - 1)}><Minus size={18} /></ToolButton>
        <ToolButton label="Aumentar tom" title="Aumentar meio tom" onClick={() => setTranspose((n) => n + 1)}><Plus size={18} /></ToolButton>

        <Divider />

        <ToolButton label="Mostrar ou ocultar acordes" title="Painel de acordes usados" onClick={() => setShowChords((v) => !v)} active={showChords}><Music size={18} className={showChords ? '' : 'text-orange-400'} /></ToolButton>
        <ToolButton label="Graus harmônicos" title="Alternar acordes e graus harmônicos" onClick={() => setShowDegrees((v) => !v)} active={showDegrees}><span className="text-sm font-bold">#</span></ToolButton>
        <ToolButton label="Acordes maiores" title="Ampliar acordes sem ampliar a letra" onClick={() => setChordScale((v) => !v)} active={chordScale}><Music size={18} className={chordScale ? '' : 'text-orange-400/60'} /></ToolButton>
        <ToolButton label="Acordes usados" title="Acordes usados na música" onClick={() => setShowChords((v) => !v)} active={showChords}><FileText size={18} className={showChords ? '' : 'text-sky-400'} /></ToolButton>
        <ToolButton label="Reiniciar visualização" title="Reiniciar fonte, tom e rolagem" onClick={reset}><RotateCcw size={18} /></ToolButton>

        <Divider />

        <ToolButton label={pedal === 'on' ? 'Pedal conectado' : 'Conectar pedal'} title={pedal === 'error' ? 'Nenhum pedal MIDI encontrado neste aparelho' : 'Conectar pedal Bluetooth/USB (MIDI)'} onClick={() => { void conectarPedal() }} active={pedal === 'on'}><Bluetooth size={18} className={pedal === 'error' ? 'text-amber-400' : ''} /></ToolButton>
        <ToolButton label="Buscar música" title="Buscar música no setlist" onClick={() => setSetlistOpen(true)}><Search size={18} /></ToolButton>
        <ToolButton label="Zoom bloqueado" title={zoomLocked ? 'Zoom bloqueado' : 'Zoom liberado'} onClick={() => setZoomLocked((v) => !v)} active={!zoomLocked}><ZoomIn size={18} className={zoomLocked ? 'text-amber-400' : ''} /></ToolButton>
        {song.youtubeUrl && <ToolButton label="Abrir vídeo" title="Abrir vídeo da música" onClick={() => openFloatingVideo({ title: song.title, url: song.youtubeUrl! })}><Video size={18} /></ToolButton>}

        <Divider />
        <span className="shrink-0 rounded-md bg-white/5 px-2 py-1 text-[11px] font-semibold tabular-nums text-zinc-400">{index + 1}/{total}</span>
      </div>

      {/* Versão compacta para celular: menu de acordes, tom e navegação essenciais */}
      <div aria-label="Barra de ferramentas compacta" role="toolbar"
        className="stage-controls pointer-events-auto flex w-full max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl border border-white/10 bg-zinc-950/85 px-1 py-1 shadow-[0_14px_40px_-18px_rgba(0,0,0,.9)] backdrop-blur-xl sm:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ToolButton label="Sair da apresentação" title="Sair da apresentação" onClick={onExit}><X size={18} /></ToolButton>
        <ToolButton label="Música anterior" title="Música anterior" onClick={onPrev} disabled={index === 0}><ChevronLeft size={18} /></ToolButton>
        <ToolButton label="Próxima música" title="Próxima música" onClick={onNext}><ChevronRight size={18} /></ToolButton>
        <Divider />
        <ToolButton label="Diminuir tom" title="Diminuir meio tom" onClick={() => setTranspose((n) => n - 1)}><Minus size={16} /></ToolButton>
        <ToolButton label="Aumentar tom" title="Aumentar meio tom" onClick={() => setTranspose((n) => n + 1)}><Plus size={16} /></ToolButton>
        <Divider />
        <ToolButton label="Diminuir fonte" title="Diminuir fonte" onClick={() => setFontSizeOffset((n) => Math.max(isPhone ? 17 : 12, baseFontSize + n - 2) - baseFontSize)}><span className="text-[10px] font-bold">A−</span></ToolButton>
        <ToolButton label="Aumentar fonte" title="Aumentar fonte" onClick={() => setFontSizeOffset((n) => Math.min(40, baseFontSize + n + 2) - baseFontSize)}><span className="text-[10px] font-bold">A+</span></ToolButton>
        <Divider />
        <ToolButton label="Menu de acordes" title="Acordes usados na música" onClick={() => setShowChords((v) => !v)} active={showChords}><Music size={17} className={showChords ? '' : 'text-orange-400'} /></ToolButton>
        <ToolButton label="Mostrar ou ocultar partes da música" title="Partes da música" onClick={() => setPartsOpen((v) => !v)} active={partsOpen}><LayoutGrid size={17} /></ToolButton>
        <ToolButton label="Setlist rápido" title="Setlist" onClick={() => setSetlistOpen(true)}><ListMusic size={17} className="text-emerald-400" /></ToolButton>
      </div>
    </div>

    <button type="button" aria-label="Música anterior" title="Música anterior" disabled={index === 0} onClick={onPrev}
      className="fixed left-0 top-24 z-20 hidden h-24 w-9 items-center justify-center rounded-r-2xl border border-l-0 border-white/10 bg-zinc-900/60 text-zinc-300 shadow-lg backdrop-blur transition-all hover:bg-zinc-800/90 hover:text-white disabled:cursor-not-allowed disabled:opacity-25 sm:flex">
      <ChevronLeft size={22} />
    </button>
    <button type="button" aria-label="Próxima música" title="Próxima música" onClick={onNext}
      className="fixed right-0 top-24 z-20 hidden h-24 w-9 items-center justify-center rounded-l-2xl border border-r-0 border-white/10 bg-zinc-900/60 text-zinc-200 shadow-lg backdrop-blur transition-all hover:bg-zinc-800/90 hover:text-white sm:flex">
      <ChevronRight size={22} />
    </button>

    <div className={`fixed right-2 top-20 z-40 transition-all duration-300 sm:right-4 sm:top-24 ${tomOpen ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-x-full opacity-0'}`}>
      <div className="min-w-[140px] rounded-lg border border-zinc-700 bg-zinc-900/95 p-4 shadow-xl backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-semibold text-zinc-400">Tom</span>
          <button type="button" aria-label="Fechar painel de tom" title="Fechar" onClick={() => setTomOpen(false)} className="flex h-7 w-7 items-center justify-center rounded text-zinc-400 hover:text-white"><X size={14} /></button>
        </div>
        <select aria-label="Tom da música" value={currentRoot} onChange={(e) => pickKey(e.target.value)}
          className="h-11 w-full rounded border border-zinc-600 bg-zinc-800 px-2 text-base text-white">
          {KEYS.slice(0, 12).map((key) => <option key={key} value={key}>{key}</option>)}
        </select>
        <div className="mt-3 flex gap-2">
          <button type="button" aria-label="Diminuir meio tom" title="Diminuir meio tom" onClick={() => setTranspose((n) => n - 1)} className="h-11 flex-1 rounded border border-zinc-600 text-lg">−</button>
          <button type="button" aria-label="Aumentar meio tom" title="Aumentar meio tom" onClick={() => setTranspose((n) => n + 1)} className="h-11 flex-1 rounded border border-zinc-600 text-lg">+</button>
        </div>
        <button type="button" onClick={() => setTranspose(0)} className="mt-3 h-10 w-full rounded border border-zinc-600 text-sm text-zinc-300">Normal</button>
      </div>
    </div>

    <div className="px-2 pb-28 pt-16 sm:px-8 sm:pb-12 sm:pt-28">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 text-center sm:mb-10">
          <h1 className="mb-2 text-3xl font-extrabold tracking-tight text-white sm:text-6xl">{song.title}</h1>
          <p className="text-base font-medium text-zinc-400 sm:text-xl">{song.artist}</p>
          <div className="mx-auto mt-7 max-w-4xl space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" data-panel="chords" onClick={() => setShowChords((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${showChords ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:text-white'}`}>
                <Music size={13} /> {showChords ? 'Esconder Acordes' : 'Mostrar Acordes'}
              </button>
              <button type="button" data-panel="field" onClick={() => setShowField((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${showField ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:text-white'}`}>
                <Gauge size={13} /> {showField ? 'Esconder Campo' : 'Mostrar Campo'}
              </button>
              <button type="button" data-panel="loop" onClick={() => setShowLoop((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${showLoop ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:text-white'}`}>
                <Repeat size={13} /> {showLoop ? 'Esconder Loop' : 'Mostrar Loop'}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full bg-emerald-500/90 px-4 py-1.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/40 ring-1 ring-white/10">Tom: {currentKey}</span>
              <span className="rounded-full bg-orange-500/90 px-4 py-1.5 text-sm font-semibold text-white shadow-lg shadow-orange-950/40 ring-1 ring-white/10">BPM: {song.bpm || 120} · {song.timeSignature || '4/4'}</span>
            </div>
          </div>
        </div>

        {showChords && <div className="mb-6 rounded-lg border border-zinc-700 bg-zinc-800/50 p-4 backdrop-blur">
          <h2 className="mb-3 flex items-center justify-center gap-2 text-sm font-semibold text-zinc-300"><Music size={15} className="text-orange-400" /> Acordes Utilizados na Música</h2>
          <div className="flex flex-wrap justify-center gap-2">
            {usedChords.length ? usedChords.map((chord) => <span key={chord} className="rounded-md bg-orange-600 px-3 py-1.5 text-sm text-white">{chord}</span>)
              : <span className="text-sm text-zinc-400">Nenhum acorde nesta cifra.</span>}
          </div>
        </div>}

        {showField && <div className="mb-6 rounded-lg border border-zinc-700 bg-zinc-800/50 p-4 backdrop-blur">
          <h2 className="mb-3 text-center text-sm font-semibold text-zinc-300">Campo Harmônico de {currentRoot} - 7 Acordes</h2>
          <div className="grid grid-cols-7 gap-2">
            {field.map((item) => <div key={item.degree} className="text-center">
              <div className="rounded-t bg-blue-600 px-2 py-1 text-xs font-bold text-white">{item.degree}</div>
              <div className="rounded-b bg-zinc-700 px-2 py-2 text-sm font-semibold text-white">{item.chord}</div>
            </div>)}
          </div>
          <p className="mt-3 text-center text-[11px] text-zinc-500">Graus harmônicos em algarismos romanos • Maiúsculas = Maior • Minúsculas = menor • ° = diminuto</p>
        </div>}

        {showLoop && <div className="mb-8">
          <div className="overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 select-none">
            <div className="space-y-3 border-b border-zinc-700 bg-zinc-800 p-3">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-green-400"><Repeat size={14} /> Loop de Trecho</span>
              <div className="flex flex-wrap gap-1">
                {sections.map((section) => <button key={`${section.name}-${section.occurrence}`} type="button" aria-pressed={activeLine === section.line} onClick={() => selectSection(section)} className={`rounded border px-2 py-0.5 font-mono text-xs ${activeLine === section.line ? 'border-emerald-400/50 bg-emerald-400/15 text-emerald-200' : 'border-zinc-600 bg-zinc-700 text-zinc-300 hover:border-zinc-400'}`}>{shortCode(section.name, section.occurrence)}</button>)}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <button type="button" aria-pressed={autoScroll} onClick={() => setAutoScroll((v) => !v)} className={`rounded border px-2 py-1 ${autoScroll ? 'border-emerald-400/50 bg-emerald-400/15 text-emerald-200' : 'border-zinc-600 text-zinc-300 hover:border-zinc-400'}`}>{autoScroll ? 'Parar rolagem' : 'Iniciar rolagem'}</button>
                <span>Velocidade</span>
                {[1, 2, 3, 4, 5].map((speed) => <button key={speed} type="button" aria-label={`Velocidade ${speed}`} aria-pressed={scrollSpeed === speed} onClick={() => setScrollSpeed(speed)} className={`h-6 w-6 rounded border ${scrollSpeed === speed ? 'border-emerald-400/50 bg-emerald-400/15 text-emerald-200' : 'border-zinc-600 text-zinc-300 hover:border-zinc-400'}`}>{speed}</button>)}
              </div>
            </div>
            <ol className="max-h-64 overflow-y-auto p-3 text-sm text-zinc-300">
              {content.split('\n').slice(0, 24).map((line, i) => <li key={i} className="flex gap-3 font-mono"><span className="w-6 text-right text-zinc-600">{i + 1}</span><span>{line || '\u00a0'}</span></li>)}
            </ol>
          </div>
        </div>}

        <div className="min-h-[320px] rounded-2xl border border-white/5 bg-zinc-900/50 p-3 font-mono leading-relaxed shadow-2xl shadow-black/40 backdrop-blur sm:min-h-[500px] sm:p-10">
          <ChordSheet ref={sheetRef} content={content} className="stage-sheet" ariaLabel="Cifra da apresentação"
            colors={{
              chorus: settings.chorus ?? SHEET_COLORS.chorus,
              chord: settings.chord ?? SHEET_COLORS.chord,
              text: settings.text ?? SHEET_COLORS.text,
              tab: settings.tab ?? SHEET_COLORS.tab,
              secondVoice: settings.secondVoice ?? SHEET_COLORS.secondVoice,
            }}
            style={{ fontSize: `${fontSize}px`, fontFamily, lineHeight, backgroundColor: settings.background, color: settings.text }}
            showChords uppercase={settings.showUppercase} activeSectionIndex={activeLine ?? undefined}
            chordClassName={chordScale ? 'stage-chords-lg' : ''}
            chordTransform={showDegrees ? (line) => chordsToDegrees(line, currentKey) : undefined}
            activeRange={activeLine !== null && activeEnd !== null ? [activeLine, activeEnd] : undefined} />
        </div>
      </div>
    </div>

    {partsOpen && (
      <div
        data-parts-panel
        className={`fixed z-30 rounded-2xl border border-white/10 bg-[#0B0E14]/95 shadow-2xl shadow-black/50 backdrop-blur-xl gap-1 overflow-y-auto px-2 py-1.5 [scrollbar-color:rgba(255,255,255,0.25)_transparent] [scrollbar-width:thin] ${partsOrientation === 'row'
          ? 'inset-x-2 bottom-2 top-auto w-auto flex flex-row flex-wrap items-center justify-center max-h-[26vh]'
          : 'right-0 top-1/2 bottom-auto w-[60px] -translate-y-1/2 flex flex-col flex-nowrap items-center max-h-[80vh] rounded-l-2xl rounded-r-none border-r-0 px-1.5 py-1.5'}
      `}>
        <div className="w-full flex items-center justify-between gap-1 mb-1">
          <button type="button" aria-label="Esconder partes da música" title="Esconder partes da música" onClick={() => setPartsOpen(false)}
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"><X size={14} /></button>
          <button type="button" aria-label="Orientação das partes" title={partsOrientation === 'row' ? 'Partes na vertical' : 'Partes na horizontal'} onClick={() => setPartsOrientation((o) => (o === 'row' ? 'col' : 'row'))}
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/10 hover:text-white">
            {partsOrientation === 'row' ? <LayoutList size={13} /> : <LayoutGrid size={13} />}
          </button>
        </div>
        {sections.map((section) => <button key={`${section.name}-${section.occurrence}`} type="button"
          aria-label={`Ir para parte ${section.name}`} title={section.name} onClick={() => selectSection(section)}
          style={{ backgroundColor: sectionColor(section.name), opacity: settings.sectionNavOpacity / 100 }}
          className={`flex shrink-0 items-center justify-center rounded-lg border border-white/10 text-[10px] font-bold text-white transition-all hover:brightness-125 ${settings.compactMode ? (partsOrientation === 'row' ? 'min-h-[28px]' : 'min-w-[28px]') : (partsOrientation === 'row' ? 'min-h-[36px] w-11' : 'min-w-[36px] h-11')} ${activeLine === section.line ? 'ring-2 ring-[#00FF7F]' : ''}`}>
          {shortCode(section.name, section.occurrence)}
        </button>)}
        <button type="button" aria-label="Esconder partes pelo olho" title="Esconder partes"
          onClick={() => setPartsOpen(false)}
          className="mt-1 flex h-7 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"><EyeOff size={14} /></button>
      </div>
    )}

    {!partsOpen && <button type="button" aria-label="Mostrar partes da música" title="Mostrar partes da música"
      onClick={() => setPartsOpen(true)}
      className="fixed bottom-2 right-2 z-30 flex h-11 w-11 translate-y-0 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/85 text-white shadow-lg backdrop-blur transition-colors hover:bg-zinc-800 sm:bottom-auto sm:right-0 sm:top-1/2 sm:h-16 sm:w-9 sm:-translate-y-1/2 sm:rounded-l-2xl sm:rounded-r-none sm:border-r-0">
      <LayoutGrid size={18} />
    </button>}

    <div className="fixed bottom-6 left-4 z-50 hidden flex-col items-center gap-1 rounded-full border border-white/10 bg-zinc-950/80 p-1.5 shadow-xl shadow-black/40 backdrop-blur-xl sm:flex">
      <span className="px-1 text-[10px] font-semibold tabular-nums text-zinc-400">{fontSize}px</span>
      <button type="button" aria-label="Aumentar fonte" title="Aumentar fonte" onClick={() => setFontSizeOffset((n) => Math.min(40, baseFontSize + n + 2) - baseFontSize)}
        className="flex h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 active:scale-95"><Plus size={18} /></button>
      <button type="button" aria-label="Diminuir fonte" title="Diminuir fonte" onClick={() => setFontSizeOffset((n) => Math.max(isPhone ? 17 : 12, baseFontSize + n - 2) - baseFontSize)}
        className="flex h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 active:scale-95"><Minus size={18} /></button>
    </div>

    <div aria-label="Rodapé da apresentação" data-stage-footer
      className="fixed inset-x-0 bottom-0 z-40 hidden items-stretch gap-2 border-t border-white/10 bg-zinc-950/85 px-3 py-2 pl-20 text-xs text-zinc-300 shadow-[0_-10px_30px_-20px_rgba(0,0,0,.9)] backdrop-blur-xl sm:flex">
      <div className="flex w-1/3 min-w-0 flex-col justify-center">
        <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Anterior</span>
        {songs[index - 1] ? <>
          <span className="truncate font-semibold text-zinc-200">{songs[index - 1].title}</span>
          <span className="truncate text-[10px] text-zinc-500">{songs[index - 1].key}{songs[index - 1].bpm ? ` · ${songs[index - 1].bpm} BPM` : ''}</span>
        </> : <span className="text-zinc-600">—</span>}
      </div>
      <div className="flex w-1/3 min-w-0 flex-col items-center justify-center border-x border-white/10 px-2 text-center">
        <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-400">Agora · {index + 1}/{total}</span>
        <span className="w-full truncate font-semibold text-white">{song.title}</span>
        <span className="w-full truncate text-[10px] text-zinc-400" title={songs[index]?.setup || songs[index]?.notes || ''}>
          {songs[index]?.setup || songs[index]?.notes || 'Sem anotações para esta música'}
        </span>
      </div>
      <div className="flex w-1/3 min-w-0 flex-col items-end justify-center text-right">
        <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400">Próxima</span>
        {songs[index + 1] ? <>
          <span className="w-full truncate font-semibold text-white">{songs[index + 1].title}</span>
          <span className="w-full truncate text-[10px] text-zinc-400" title={songs[index + 1]?.setup || songs[index + 1]?.notes || ''}>
            {songs[index + 1].key}{songs[index + 1].bpm ? ` · ${songs[index + 1].bpm} BPM` : ''}{songs[index + 1]?.setup ? ` · ${songs[index + 1].setup}` : ''}
          </span>
        </> : <span className="text-zinc-600">Fim do setlist</span>}
      </div>
    </div>

    {setlistOpen && <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={() => setSetlistOpen(false)}>
      <div className="stage-controls h-full w-full max-w-md overflow-y-auto overscroll-contain border-l border-zinc-700 bg-[#0B0E14]" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-700 bg-[#0B0E14] p-4">
          <div className="flex items-center gap-2"><ListMusic size={18} className="text-green-400" /><h2 className="text-lg font-bold">{title}</h2><span className="text-sm text-zinc-500">({total})</span></div>
          <button type="button" aria-label="Fechar setlist" title="Fechar" onClick={() => setSetlistOpen(false)} className="flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:text-white"><X size={18} /></button>
        </div>
        <div className="p-2">
          {songs.map((item, i) => <button key={`${item.title}-${i}`} type="button" aria-label={`Ir para música ${item.title}`} onClick={() => { onSelect(i); setSetlistOpen(false) }}
            className={`flex w-full items-center gap-3 rounded-lg p-3 text-left transition-colors hover:bg-zinc-800 ${i === index ? 'bg-zinc-800' : ''}`}>
            <span className="w-6 text-center text-sm text-zinc-500">{i + 1}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{item.title}</span><span className="block truncate text-xs text-zinc-400">{item.artist || 'Sem artista'}</span></span>
            <span className="rounded bg-zinc-700 px-2 py-0.5 text-xs text-zinc-300">{item.key}</span>
          </button>)}
        </div>
      </div>
    </div>}
  </div>
}
