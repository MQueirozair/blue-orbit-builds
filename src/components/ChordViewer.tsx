import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft, ChevronRight, Eye, EyeOff, Maximize2, Minus, Plus, Printer,
  Repeat, Music2, FileText, Guitar, Heart, Timer, X, Play, Pause, SkipBack,
  SkipForward, RotateCcw, Waves,
} from 'lucide-react'
import type { Song } from '../lib/types'
import { parseSheet, transposeSheet, KEYS, keyName, CHORD_RE, type Notation } from '../lib/chords'
import { store, useDb } from '../lib/store'
import { useSettings, updateSettings } from '../lib/settings'
import { abbreviateSection, sectionColor, withOpacity } from '../lib/sectionNav'
import { chordToDegree, extractSheetChords, harmonicField } from '../lib/harmony'
import { clampFontSize, speedEmoji } from '../lib/display'
import { SHEET_COLORS } from '../lib/sheetRender'
import ChordSheet from './ChordSheet'
import { autoScrollAllowed, nextScrollTop, scrollDelay } from '../lib/autoScroll'
import { buildLoopSegments, loopDelays, sectionRanges } from '../lib/songLoop'
import { downloadSong, isSongDownloaded, removeDownload } from '../lib/songDownload'
import { pedalStatus, subscribePedal, togglePedal } from '../lib/stagePedal'
import { Button, Modal, Select, Textarea, useToast } from './ui'
import CurrentLineIndicator from './CurrentLineIndicator'
import { useMetronome } from '../lib/useMetronome'
import SongToolbar from './SongToolbar'
import SheetSectionControls from './SheetSectionControls'
import SongLoopPanel from './SongLoopPanel'
import SongPrintExport from './SongPrintExport'

const FINGERINGS: Record<string, number[]> = {
  C: [-1, 3, 2, 0, 1, 0], G: [3, 2, 0, 0, 0, 3], Am: [-1, 0, 2, 2, 1, 0],
  F: [1, 3, 3, 2, 1, 1], D: [-1, -1, 0, 2, 3, 2], Em: [0, 2, 2, 0, 0, 0],
  E: [0, 2, 2, 1, 0, 0], A: [-1, 0, 2, 2, 2, 0], Dm: [-1, -1, 0, 2, 3, 1],
  G7: [3, 2, 0, 0, 0, 1], C7: [-1, 3, 2, 3, 1, 0], Fmaj7: [-1, 3, 3, 2, 1, 0],
}

function ChordDiagram({ name, onClose }: { name: string; onClose: () => void }) {
  const fingering = FINGERINGS[name]
  return <Modal open onClose={onClose} title={`Acorde ${name}`}>
    {fingering ? <svg viewBox="0 0 110 140" className="mx-auto h-52 w-44" role="img" aria-label={`Diagrama do acorde ${name}`}>
      <rect x="18" y="18" width="76" height="110" fill="none" stroke="currentColor" />
      {[0, 1, 2, 3, 4].map((i) => <line key={`f${i}`} x1="18" x2="94" y1={18 + i * 22} y2={18 + i * 22} stroke="currentColor" opacity="0.5" />)}
      {[0, 1, 2, 3, 4, 5].map((i) => <line key={`s${i}`} x1={18 + i * 15.2} x2={18 + i * 15.2} y1="18" y2="128" stroke="currentColor" opacity="0.7" />)}
      {fingering.map((fret, i) => fret === -1
        ? <text key={`n${i}`} x={18 + i * 15.2} y="14" textAnchor="middle" fontSize="12">×</text>
        : fret === 0
          ? <circle key={`n${i}`} cx={18 + i * 15.2} cy="12" r="3" fill="currentColor" />
          : <circle key={`n${i}`} cx={18 + i * 15.2} cy={18 + (fret - 0.5) * 22} r="5" fill="currentColor" />)}
    </svg> : <p className="text-sm text-muted">Este acorde não tem diagrama pronto. Use o Dicionário de acordes para consultar a forma.</p>}
  </Modal>
}

export default function ChordViewer({ song, baseTranspose = 0, mode = 'reading', onPlay, layout = 'default', onModeChange }: { song: Song; baseTranspose?: number; mode?: 'reading' | 'performance'; onPlay?: () => void; layout?: 'default' | 'clone'; onModeChange?: (mode: 'reading' | 'performance') => void }) {
  const toast = useToast()
  const settings = useSettings()
  const db = useDb()
  const sheetRef = useRef<HTMLDivElement>(null)
  const [diagram, setDiagram] = useState<string | null>(null)
  const [metronome, setMetronome] = useState(false)
  const [semitones, setSemitones] = useState(baseTranspose)
  const [capo, setCapo] = useState(song.capo ?? 0)
  const [notation, setNotation] = useState<Notation>('auto')
  const [zoom, setZoom] = useState(100)
  const [showChords, setShowChords] = useState(true)
  const [showDegrees, setShowDegrees] = useState(false)
  const [showHarmonicField, setShowHarmonicField] = useState(false)
  const [showField, setShowField] = useState(false)
  const [loop, setLoop] = useState(false)
  const [activeSection, setActiveSection] = useState(0)
  const [showAdvanced, setShowAdvanced] = useState(layout !== 'clone')
  const [printCols, setPrintCols] = useState<1 | 2>(1)
  const [printFont, setPrintFont] = useState(12)
  const [fieldText, setFieldText] = useState(song.content)
  const [autoScrollOn, setAutoScrollOn] = useState(false)
  const [scrollSpeed, setScrollSpeed] = useState(settings.scrollSpeed)
  const [showSectionGrid, setShowSectionGrid] = useState(true)
  const [showUsedChords, setShowUsedChords] = useState(false)
  const [showLoopPanel, setShowLoopPanel] = useState(false)
  const [loopStart, setLoopStart] = useState(0)
  const [loopEnd, setLoopEnd] = useState(0)
  const [loopSpeed, setLoopSpeed] = useState(3)
  const [loopPlaying, setLoopPlaying] = useState(false)
  const [currentLine, setCurrentLine] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [downloaded, setDownloaded] = useState(() => isSongDownloaded(song.id))
  const [pedalOn, setPedalOn] = useState(() => pedalStatus() === 'on')
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null)

  useEffect(() => setSemitones(baseTranspose), [baseTranspose])
  useEffect(() => setFieldText(song.content), [song.content])
  useEffect(() => { setDownloaded(isSongDownloaded(song.id)) }, [song.id])
  useEffect(() => {
    const off = subscribePedal((action) => {
      if (action === 'toggleChords') setShowChords((value) => !value)
      if (action === 'next') step(1)
      if (action === 'prev') step(-1)
    })
    return off
  })
  useEffect(() => () => { void wakeLockRef.current?.release() }, [])

  const chordsVisible = showChords && settings.showLyricsAndChords
  const fontPx = Math.round(settings.fontSize * zoom / 100)
  const lineHeight = settings.lineSpacing === 'compact' ? 1.2 : settings.lineSpacing === 'relaxed' ? 1.9 : 1.5
  const fontFamily = settings.fontFamily === 'mono' ? 'ui-monospace, SFMono-Regular, monospace' : settings.fontFamily === 'serif' ? 'Georgia, serif' : undefined

  useEffect(() => {
    if (!autoScrollAllowed(mode, settings.autoScrollEnabled, autoScrollOn)) return
    const sheet = sheetRef.current
    const page = document.scrollingElement as HTMLElement | null
    const container = sheet && sheet.scrollHeight > sheet.clientHeight + 4 ? sheet : page
    if (!container) return
    container.style.scrollBehavior = settings.scrollSmooth ? 'smooth' : 'auto'
    const advance = () => {
      const max = container.scrollHeight - container.clientHeight
      container.scrollTop = nextScrollTop(container.scrollTop, max)
    }
    const id = window.setInterval(advance, scrollDelay(scrollSpeed))
    const pause = () => { window.clearInterval(id); setAutoScrollOn(false) }
    if (settings.pauseOnManualScroll) {
      container.addEventListener('wheel', pause, { passive: true })
      container.addEventListener('touchstart', pause)
      return () => { window.clearInterval(id); container.removeEventListener('wheel', pause); container.removeEventListener('touchstart', pause) }
    }
    return () => window.clearInterval(id)
  }, [settings.autoScrollEnabled, scrollSpeed, settings.scrollSmooth, settings.pauseOnManualScroll, mode, autoScrollOn])

  useMetronome(song.bpm, metronome)

  const shift = semitones + capo
  const currentKey = keyName(song.key, shift, notation)
  const content = useMemo(() => transposeSheet(song.content, shift, song.key, notation), [song.content, shift, song.key, notation])
  const lines = useMemo(() => parseSheet(content), [content])
  const fieldChords = useMemo(() => harmonicField(currentKey), [currentKey])
  const usedChords = useMemo(() => extractSheetChords(content), [content])
  const sections = useMemo(() => lines.filter((l) => l.kind === 'section'), [lines])
  const start = sections[activeSection] ? lines.indexOf(sections[activeSection]) : 0
  const end = sections[activeSection + 1] ? lines.indexOf(sections[activeSection + 1]) : lines.length
  const visible = lines

  function step(dir: number) {
    if (!sections.length) return
    setActiveSection((n) => {
      const next = n + dir
      return loop ? (next + sections.length) % sections.length : Math.max(0, Math.min(sections.length - 1, next))
    })
    onPlay?.()
  }

  const ranges = useMemo(() => sectionRanges(lines), [lines])

  // Ao escolher uma parte, deixa o título dela no topo da área de leitura.
  // O container da cifra nem sempre é rolável (a página inteira pode rolar),
  // então ajustamos os dois: o scroll interno e o da janela.
  useEffect(() => {
    if (mode !== 'reading') return
    const el = sheetRef.current
    const node = el?.querySelector<HTMLElement>(`[data-sheet-line="${start}"]`)
    if (!el || !node) return
    const innerTop = Math.max(0, node.offsetTop - el.offsetTop)
    if (el.scrollHeight > el.clientHeight + 1) {
      el.scrollTop = innerTop
    }
    const pageTop = Math.max(0, node.getBoundingClientRect().top + window.scrollY - 180)
    window.scrollTo({ top: pageTop, behavior: 'smooth' })
  }, [start, mode, content])

  useEffect(() => {
    if (!loopPlaying) return
    const indexes = buildLoopSegments(lines, loopStart, loopEnd)
    if (!indexes.length) return
    let cursor = 0
    const tick = () => {
      const index = indexes[cursor]
      setCurrentLine(index)
      const sectionIndex = ranges.findIndex((range) => range.start === index)
      if (sectionIndex >= 0) setActiveSection(sectionIndex)
      const node = sheetRef.current?.querySelectorAll('[data-sheet-line]')[index]
      node?.scrollIntoView?.({ block: 'center' })
      cursor = (cursor + 1) % indexes.length
    }
    tick()
    const id = window.setInterval(tick, loopDelays[loopSpeed] ?? 1200)
    return () => window.clearInterval(id)
  }, [loopPlaying, loopStart, loopEnd, loopSpeed, lines, ranges])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (settings.keyboardShortcuts === false) return
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
      if (e.code === 'Space') { e.preventDefault(); step(1) }
      if (e.key === 'n' || e.key === 'N') step(1)
      if (e.key === 'p' || e.key === 'P') step(-1)
      if (e.key === '+' || e.key === '=') setSemitones((v) => v + 1)
      if (e.key === '-') setSemitones((v) => v - 1)
      if (e.key === 'j' || e.key === 'J') sheetRef.current?.scrollBy(0, 120)
      if (e.key === 'k' || e.key === 'K') sheetRef.current?.scrollBy(0, -120)
      if (e.key === 'h' || e.key === 'H') setShowChords((v) => !v)
      if (e.key === 'Home') { setActiveSection(0); if (sheetRef.current) sheetRef.current.scrollTop = 0 }
      if (e.key === 'Escape') { setLoopPlaying(false); setShowSectionGrid(false) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  function handleDownload() {
    if (downloaded) { removeDownload(song.id); setDownloaded(false); toast('info', 'Download removido deste dispositivo.') }
    else { downloadSong(song); setDownloaded(true); toast('success', 'Cifra salva para uso offline.') }
  }

  function handleReset() {
    setSemitones(baseTranspose); setCapo(0); setZoom(100); setActiveSection(0)
    setLoopPlaying(false); setAutoScrollOn(false); if (sheetRef.current) sheetRef.current.scrollTop = 0
  }

  async function toggleFullscreen() {
    const el = sheetRef.current
    if (document.fullscreenElement) { await document.exitFullscreen?.(); return }
    try {
      await el?.requestFullscreen?.()
      const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }
      wakeLockRef.current = (await nav.wakeLock?.request('screen')) ?? null
    } catch {
      toast('warning', 'Tela cheia não foi permitida neste navegador.')
    }
  }

  async function handlePedal() {
    setPedalOn((await togglePedal()) === 'on')
  }

  const toolbar = <SongToolbar
    keyLabel={currentKey}
    tempoLabel={`${song.bpm || 120} · ${song.timeSignature || '4/4'}`}
    fontSize={settings.fontSize}
    downloaded={downloaded}
    pedalActive={pedalOn}
    autoScrollActive={autoScrollOn}
    sectionGridOpen={showSectionGrid}
    onDownload={handleDownload}
    onReset={handleReset}
    onFullscreen={() => { void toggleFullscreen() }}
    onPedal={() => { void handlePedal() }}
    onAutoScroll={() => setAutoScrollOn((value) => !value)}
    onSectionGrid={() => setShowSectionGrid((value) => !value)}
    onExport={() => setExportOpen(true)}
    onFontSizeChange={(size) => updateSettings({ fontSize: clampFontSize(size) })}
  />

  return <div className={layout === 'clone' ? 'min-h-screen bg-[#0B0E14] text-white' : ''}>
    {layout === 'clone' && <header aria-label="Cabeçalho da cifra"
      className="no-print fixed inset-x-0 top-0 z-20 flex flex-col gap-2 bg-black/80 p-3 backdrop-blur">
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" aria-label="Voltar" onClick={() => { if (window.history.length > 1) window.history.back() }}><X size={18} /></Button>
        <div className="scrollbar scrollbar-hide flex min-w-0 flex-1 items-center gap-2 overflow-x-auto rounded-lg bg-zinc-800/80 p-1">{toolbar}</div>
        <Button size="sm" variant="ghost" aria-label="Mostrar controles avançados" aria-expanded={showAdvanced} onClick={() => setShowAdvanced((value) => !value)}>Controles</Button>
      </div>
      <div aria-label="Barra de auto-scroll" className="mx-auto flex items-center gap-2 rounded-lg bg-zinc-900/80 p-2 backdrop-blur">
        <Button size="sm" variant="ghost" aria-label={autoScrollOn ? 'Parar auto-scroll' : 'Iniciar auto-scroll'} onClick={() => setAutoScrollOn((value) => !value)}>
          {autoScrollOn ? <Pause size={16} /> : <Play size={16} />}
        </Button>
        <Button size="sm" variant="ghost" aria-label="Diminuir velocidade de rolagem" onClick={() => setScrollSpeed((value) => Math.max(1, value - 1))}><SkipBack size={14} /></Button>
        <span className="min-w-8 text-center font-mono text-xs text-accent" aria-live="polite">{scrollSpeed}</span>
        <Button size="sm" variant="ghost" aria-label="Aumentar velocidade de rolagem" onClick={() => setScrollSpeed((value) => Math.min(8, value + 1))}><SkipForward size={14} /></Button>
        <Button size="sm" variant="ghost" aria-label="Reiniciar rolagem" onClick={() => { setAutoScrollOn(false); if (sheetRef.current) sheetRef.current.scrollTop = 0 }}><RotateCcw size={14} /></Button>
      </div>
    </header>}
    {layout !== 'clone' && toolbar}

    {layout === 'clone' && <div className={mode === 'performance' ? 'mx-auto max-w-4xl px-4 pt-20' : 'mx-auto max-w-4xl px-4 pt-36'}>
      <h1 className={`font-bold ${mode === 'performance' ? 'text-5xl sm:text-7xl' : 'text-4xl sm:text-6xl'}`}>{song.title}</h1>
      {song.artist && <p className="mt-2 text-lg text-zinc-400">{song.artist}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="chip">Tom {currentKey}</span>
        <span className="chip">{song.bpm || 120} BPM</span>
        {capo > 0 && <span className="chip">Capo {capo}</span>}
      </div>
    </div>}

    {(layout !== 'clone' || showAdvanced) && <div className={`no-print mb-3 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface p-2 ${layout === 'clone' ? 'mx-auto mt-3 max-w-4xl' : ''}`}>
      <Select aria-label="Tom" value={song.key} onChange={(e) => { setCapo(0); setSemitones(KEYS.indexOf(e.target.value) - KEYS.indexOf(song.key)) }} className="!w-24">
        {KEYS.map((k, i) => <option key={`${k}-${i}`} value={k}>{k}</option>)}
      </Select>
      <Button size="sm" aria-label="Diminuir um semitom" onClick={() => setSemitones((n) => n - 1)}><Minus size={14} /></Button>
      <span className="min-w-12 text-center font-mono text-sm text-accent" aria-live="polite">{semitones > 0 ? `+${semitones}` : semitones}</span>
      <Button size="sm" aria-label="Aumentar um semitom" onClick={() => setSemitones((n) => n + 1)}><Plus size={14} /></Button>
      <span className="mx-1 h-6 w-px bg-border" />
      <label className="flex items-center gap-1 text-xs text-muted"><Guitar size={14} className="text-accent" /> {mode !== 'performance' && 'Capo'}
        <Select aria-label="Capotraste" title="Capotraste (0 a 12)" value={capo} onChange={(e) => setCapo(Number(e.target.value))} className="!w-16 !py-1 !text-xs">
          {Array.from({ length: 13 }, (_, i) => <option key={i} value={i}>{i}</option>)}
        </Select>
      </label>
      <Button size="sm" variant="ghost" aria-label="Alternar notação com sustenido ou bemol" title="Alternar sustenido/bemol"
        onClick={() => setNotation(notation === 'flat' ? 'sharp' : 'flat')}>
        {notation === 'flat' ? '♭' : '♯'}
      </Button>
      <span className="chip !py-1 !text-xs" title="Tom que soa com capo e transposição">Soa {keyName(song.key, shift, notation)}</span>
      <span className="mx-1 h-6 w-px bg-border" />
      <Button size="sm" aria-label="Diminuir zoom" disabled={db.zoomLocked} onClick={() => setZoom((z) => Math.max(70, z - 10))}><Minus size={14} /></Button>
      <span className="min-w-10 text-center text-xs text-muted">{zoom}%</span>
      <Button size="sm" aria-label="Aumentar zoom" disabled={db.zoomLocked} onClick={() => setZoom((z) => Math.min(180, z + 10))}><Plus size={14} /></Button>
      <Button size="sm" variant={zoom === 100 ? 'ghost' : 'secondary'} aria-label="Reiniciar zoom" disabled={db.zoomLocked} onClick={() => setZoom(100)}><Maximize2 size={14} /></Button>
      <Button size="sm" variant="ghost" aria-label={db.zoomLocked ? 'Desbloquear zoom' : 'Bloquear zoom'} title={db.zoomLocked ? 'Zoom bloqueado' : 'Zoom livre'} onClick={() => store.toggleZoom()}>{db.zoomLocked ? '🔒' : '🔓'}</Button>
      <span className="mx-1 h-6 w-px bg-border" />
      <Button size="sm" variant="ghost" aria-pressed={chordsVisible} aria-label="Mostrar ou ocultar acordes" title="Mostrar ou ocultar acordes" onClick={() => setShowChords(!chordsVisible)}>
        {chordsVisible ? <Eye size={14} /> : <EyeOff size={14} />}{mode !== 'performance' && ' Acordes'}
      </Button>
      <Button size="sm" variant={showDegrees ? 'primary' : 'ghost'} aria-pressed={showDegrees} aria-label="Mostrar graus harmônicos" title="Mostrar graus harmônicos"
        onClick={() => setShowDegrees(!showDegrees)}>{showDegrees ? 'I' : '#'}</Button>
      <Button size="sm" variant={showHarmonicField ? 'primary' : 'ghost'} aria-pressed={showHarmonicField} aria-label="Mostrar campo harmônico" title="Mostrar campo harmônico: acordes da tonalidade"
        onClick={() => setShowHarmonicField(!showHarmonicField)}><Waves size={14} />{mode !== 'performance' && ' Harmônico'}</Button>
      <Button size="sm" variant={showField ? 'primary' : 'ghost'} aria-pressed={showField} aria-label="Mostrar ou ocultar campo da cifra" title="Mostrar ou ocultar campo harmônico da cifra"
        onClick={() => setShowField(!showField)}><FileText size={14} />{mode !== 'performance' && ' Campo'}</Button>
      <Button size="sm" variant="ghost" aria-label="Velocidade do auto-scroll" title={`Velocidade ${speedEmoji(scrollSpeed)}`}
        onClick={() => setScrollSpeed((value) => value >= 8 ? 1 : value + 1)}>{speedEmoji(scrollSpeed)}</Button>
      <Button size="sm" variant={showLoopPanel ? 'primary' : 'ghost'} aria-label="Loop de trecho" title="Selecionar trecho para repetir"
        onClick={() => { setLoopStart(start); setLoopEnd(Math.max(start, end - 1)); setShowLoopPanel((value) => !value) }}><Repeat size={14} />{mode !== 'performance' && ' Trecho'}</Button>
      <Button size="sm" variant={showUsedChords ? 'primary' : 'ghost'} aria-label="Acordes usados" title="Ver acordes usados na música"
        onClick={() => setShowUsedChords((value) => !value)}><Music2 size={14} />{mode !== 'performance' && ' Acordes usados'}</Button>
      <Button size="sm" variant={loop ? 'primary' : 'ghost'} aria-pressed={loop} aria-label="Loop" title="Ativar ou desativar loop" onClick={() => setLoop(!loop)}><Repeat size={14} />{mode !== 'performance' && ' Loop'}</Button>
      <Button size="sm" variant={metronome ? 'primary' : 'ghost'} aria-pressed={metronome} disabled={!song.bpm} aria-label="Metrônomo" title={song.bpm ? `Metrônomo em ${song.bpm} BPM` : 'Esta cifra não tem BPM'} onClick={() => setMetronome(!metronome)}><Timer size={14} />{mode !== 'performance' && ' Metrônomo'}</Button>
      <Button size="sm" variant="ghost" aria-label="Favoritar cifra" onClick={() => { store.updateSong(song.id, { ...song, favorite: !song.favorite }); toast('success', song.favorite ? 'Removida dos favoritos.' : 'Cifra favoritada.') }}><Heart size={14} fill={song.favorite ? 'currentColor' : 'none'} /></Button>
      {mode !== 'performance' && <label className="flex items-center gap-1 text-xs text-muted">PDF
        <Select aria-label="Colunas no PDF" value={printCols} onChange={(e) => setPrintCols(Number(e.target.value) as 1 | 2)} className="!w-16 !py-1 !text-xs">
          <option value={1}>1 coluna</option><option value={2}>2 colunas</option>
        </Select>
        <Select aria-label="Tamanho da fonte no PDF" value={printFont} onChange={(e) => setPrintFont(Number(e.target.value))} className="!w-16 !py-1 !text-xs">
          {[10, 11, 12, 14, 16].map((n) => <option key={n} value={n}>{n}pt</option>)}
        </Select>
      </label>}
      <Button size="sm" variant="ghost" aria-label="Imprimir cifra" title="Imprimir cifra" onClick={() => window.print()}><Printer size={14} />{mode !== 'performance' && ' Imprimir'}</Button>
      <div className="ml-auto flex items-center gap-1">
        <Button size="sm" aria-label="Seção anterior" onClick={() => step(-1)}><ChevronLeft size={15} /></Button>
        <span className="min-w-16 text-center text-xs text-muted">{sections.length ? sections[activeSection].text.replace(/[\[\]]/g, '') : '—'}</span>
        <Button size="sm" aria-label="Próxima seção" onClick={() => step(1)}><ChevronRight size={15} /></Button>
      </div>
    </div>}

    {showLoopPanel && <SongLoopPanel
      sections={sections.map((item) => item.text.replace(/[\[\]]/g, ''))}
      start={loopStart} end={loopEnd} speed={loopSpeed} playing={loopPlaying}
      onStartChange={setLoopStart} onEndChange={setLoopEnd} onSpeedChange={setLoopSpeed}
      onPlay={() => setLoopPlaying((value) => !value)} onStop={() => setLoopPlaying(false)}
      onReset={() => { setLoopStart(0); setLoopEnd(Math.max(0, lines.length - 1)); setLoopPlaying(false) }}
    />}

    <CurrentLineIndicator line={currentLine} show={loopPlaying} />

    {showUsedChords && <div className="no-print mb-3 rounded-md border border-border bg-surface p-3" aria-label="Acordes usados na música">
      <h3 className="mb-2 text-sm font-semibold">Acordes usados na música</h3>
      <div className="flex flex-wrap gap-2">
        {usedChords.length ? usedChords.map((chord) => <span key={chord} className="chip">{chord}</span>)
          : <span className="text-xs text-muted">Nenhum acorde identificado.</span>}
      </div>
    </div>}

    {showField && <div className="no-print mb-3 rounded-md border border-border bg-surface p-3">
      <h3 className="mb-2 text-sm font-semibold">Campo da cifra</h3>
      <p className="mb-2 text-xs text-muted">Edite aqui o texto original. O visualizador acima mostra o resultado com a transposição e o capo atuais.</p>
      <Textarea aria-label="Campo da cifra" rows={8} value={fieldText} onChange={(e) => setFieldText(e.target.value)} className="font-mono !text-xs" />
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="primary" onClick={() => { store.updateSong(song.id, { content: fieldText }); toast('success', 'Campo salvo neste dispositivo.') }}>Salvar campo</Button>
        <Button size="sm" variant="ghost" onClick={() => { setFieldText(song.content); setShowField(false) }}>Cancelar</Button>
      </div>
    </div>}

    {showHarmonicField && <div className="no-print mb-3 rounded-md border border-border bg-surface p-3" aria-label="Campo harmônico">
      <h3 className="mb-2 text-sm font-semibold">Campo harmônico de {currentKey}</h3>
      <p className="mb-2 text-xs text-muted">Graus harmônicos em algarismos romanos • Maiúsculas = Maior • Minúsculas = menor • ° = diminuto</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {fieldChords.map((entry) => <span key={entry.degree} className="chip"><strong className="mr-1 text-accent">{entry.degree}</strong>{entry.chord}</span>)}
      </div>
      <h4 className="mb-2 text-xs font-semibold text-muted">Acordes usados na música</h4>
      <div className="flex flex-wrap gap-2">
        {usedChords.length ? usedChords.map((chord) => <span key={chord} className="chip">{chord}</span>) : <span className="text-xs text-muted">Nenhum acorde identificado.</span>}
      </div>
    </div>}

    {sections.length > 0 && mode === 'reading' && layout !== 'clone' && <div className="no-print mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Seções da cifra">
      {sections.map((s, i) => <button key={i} role="tab" aria-selected={i === activeSection}
        className={`chip ${i === activeSection ? 'section-active !border-accent !text-accent' : 'hover:!text-text'}`}
        style={{ backgroundColor: withOpacity(sectionColor(s.text), settings.sectionNavOpacity), borderColor: withOpacity(sectionColor(s.text), settings.sectionNavOpacity) }}
        title={s.text.replace(/[\[\]]/g, '')}
        onClick={() => { setActiveSection(i); onPlay?.() }}>{settings.compactMode ? abbreviateSection({ name: s.text }) : s.text.replace(/[\[\]]/g, '')}</button>)}
    </div>}

    <SheetSectionControls
      sections={ranges.map((range) => ({ name: range.name, line: range.start }))}
      activeLine={start}
      onSelect={(section) => {
        const index = ranges.findIndex((range) => range.start === section.line)
        if (index >= 0) {
          setActiveSection(index)
          onPlay?.()
        }
      }}
      onHide={() => setShowSectionGrid(false)}
      opacity={settings.sectionNavOpacity}
      showFloating={showSectionGrid}
    />

    <div className={layout === 'clone' ? 'mx-auto max-w-4xl px-4 pb-24' : ''}>
    <ChordSheet ref={sheetRef} content={visible.map((line) => line.text).join('\n')} ariaLabel={`Cifra de ${song.title}`}
      colors={{
        chorus: settings.chorus ?? SHEET_COLORS.chorus,
        chord: settings.chord ?? SHEET_COLORS.chord,
        text: settings.text ?? SHEET_COLORS.text,
        tab: settings.tab ?? SHEET_COLORS.tab,
        secondVoice: settings.secondVoice ?? SHEET_COLORS.secondVoice,
      }}
      className={layout === 'clone'
        ? `sheet-print print-cols-${printCols} scrollbar max-h-[70vh] overflow-auto rounded-lg bg-zinc-900/50 p-4 backdrop-blur sm:p-6`
        : `sheet-print print-cols-${printCols} card scrollbar overflow-auto bg-bg p-4`}
      style={{ fontSize: `${fontPx}px`, fontFamily, lineHeight: settings.highlightCurrentSection && mode === 'performance' ? lineHeight * 1.1 : lineHeight, backgroundColor: settings.background, color: settings.text, ['--print-font' as string]: `${printFont}pt` }}
      showChords={chordsVisible} uppercase={settings.showUppercase}
      chordTransform={(text) => showDegrees
        ? text.replace(new RegExp(CHORD_RE.source, 'g'), (chord) => chordToDegree(chord, currentKey) ?? chord)
        : text}
      lineIndexOffset={0}
      activeSectionIndex={sections.length ? start : undefined}
      activeRange={sections.length ? [start, Math.max(start, end - 1)] : undefined}
      chordTitle={(token) => settings.showDiagrams && token ? `Ver diagrama de ${token}` : undefined}
      onChordClick={(token) => setDiagram(token)} />
    </div>
    {layout === 'clone' && <div className="no-print fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
      <Button size="sm" aria-label="Modo Leitura" variant="primary" className="!border-[#00FF7F] !text-black"
        onClick={() => onModeChange?.('reading')}>Leitura</Button>
      <Button size="sm" aria-label="Modo Performance" variant="secondary" className="!border-yellow-400 !text-yellow-400"
        onClick={() => onModeChange?.('performance')}>Performance</Button>
    </div>}
    {diagram && <ChordDiagram name={diagram} onClose={() => setDiagram(null)} />}
    <SongPrintExport title={song.title} artist={song.artist} keyLabel={currentKey}
      content={content} open={exportOpen} trigger={false} onClose={() => setExportOpen(false)} />
    {layout !== 'clone' && <p className="no-print mt-2 flex items-center gap-1 text-xs text-muted"><Music2 size={12} /> {settings.keyboardShortcuts === false ? 'Atalhos de teclado desligados nas configurações.' : 'Use ← → ou Espaço para trocar de seção; n/p, +/−, j/k e h para pedal e cifras.'} {loop && 'Loop ativo.'}</p>}
  </div>
}
