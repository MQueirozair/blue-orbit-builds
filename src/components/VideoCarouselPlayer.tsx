import { useEffect, useMemo, useRef, useState } from 'react'
import { ExternalLink, Pause, Play, Repeat2, SkipBack, Trash2 } from 'lucide-react'
import { Button, Select } from './ui'
import ChordSheet from './ChordSheet'
import CurrentLineIndicator from './CurrentLineIndicator'
import SectionNavGrid from './SectionNavGrid'
import { KEYS, parseSheet, transposeSheet } from '../lib/chords'
import { getYouTubeId, isEmbedError, youtubeEmbedUrl } from '../lib/video'
import { parseSongSections, type SongSection } from '../lib/songSections'
import { getSectionNavOpacity } from '../lib/sectionNav'
import { createLoop, deleteLoop, loadLoops, saveLoops, type LoopMode, type VideoLoop } from '../lib/videoCarousel'
import { clamp, formatTime } from '../lib/videoPlayback'
import { sendYouTubeCommand } from '../lib/youtubePlayer'
import { useMetronome } from '../lib/useMetronome'
import { subscribePedal, togglePedal, pedalStatus, type PedalStatus } from '../lib/stagePedal'
import type { Song } from '../lib/types'

export type VideoCarouselPlayerProps = {
  song: Song
  mode: LoopMode
  startPlaying?: boolean
  playRequest?: number
  onModeChange: (mode: LoopMode) => void
  onNext: () => void
  onPrev: () => void
  onEnded: () => void
}

const ROOT_SEMITONES: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4,
  F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11,
}

function semitoneOf(key: string): number {
  return ROOT_SEMITONES[key.replace(/m$/, '')] ?? 0
}

let loopCounter = 0
function nextLoopId(): string {
  loopCounter += 1
  return `loop-${Date.now()}-${loopCounter}`
}

export default function VideoCarouselPlayer({
  song, mode, startPlaying = false, playRequest = 0, onModeChange, onNext, onPrev, onEnded,
}: VideoCarouselPlayerProps) {
  const videoId = getYouTubeId(song.youtubeUrl || '')
  const storageId = videoId || song.id
  const sections = useMemo(() => parseSongSections(song.content), [song.content])
  const sectionOpacity = getSectionNavOpacity()

  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [awaitingPlay, setAwaitingPlay] = useState(false)
  const [markA, setMarkA] = useState<number | null>(null)
  const [markB, setMarkB] = useState<number | null>(null)
  const [loops, setLoops] = useState<VideoLoop[]>(() => loadLoops(storageId))
  const [activeLoopId, setActiveLoopId] = useState<string | number | null>(null)
  const [showLyrics, setShowLyrics] = useState(true)
  const [hideChords, setHideChords] = useState(false)
  const [fontSize, setFontSize] = useState(16)
  const [displayKey, setDisplayKey] = useState('')
  const [showMetronome, setShowMetronome] = useState(false)
  const [activeSectionKey, setActiveSectionKey] = useState<string | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [notice, setNotice] = useState('')
  const [pedal, setPedal] = useState<PedalStatus>(() => pedalStatus())

  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const lyricsRef = useRef<HTMLDivElement | null>(null)
  const activeLoop = loops.find((loop) => loop.id === activeLoopId)
  const activeLoopRef = useRef(activeLoop)
  const modeRef = useRef(mode)
  const durationRef = useRef(duration)
  const playingRef = useRef(playing)
  const awaitingRef = useRef(awaitingPlay)
  const onEndedRef = useRef(onEnded)
  const lastRemoteRef = useRef(0)
  activeLoopRef.current = activeLoop
  modeRef.current = mode
  durationRef.current = duration
  playingRef.current = playing
  awaitingRef.current = awaitingPlay
  onEndedRef.current = onEnded

  function command(func: string, args: unknown[] = []) {
    return sendYouTubeCommand(iframeRef.current, func, args)
  }

  function seek(time: number) {
    const safe = clamp(time, 0, durationRef.current > 0 ? durationRef.current : time)
    command('seekTo', [safe, true])
    setCurrentTime(safe)
    lastRemoteRef.current = Date.now()
  }

  useMetronome(song.bpm, showMetronome)

  // Reset só quando o vídeo muda: trocar o modo não pode apagar marcas do usuário.
  useEffect(() => {
    setCurrentTime(0)
    setDuration(0)
    setPlaying(false)
    setAwaitingPlay(false)
    setMarkA(null)
    setMarkB(null)
    setLoops(loadLoops(storageId))
    setActiveLoopId(null)
    setActiveSectionKey(null)
    setDisplayKey('')
    setBlocked(false)
    setNotice('')
  }, [song.id, storageId])

  // Autoplay é uma intenção: só vira "tocando" após confirmação do player ou gesto.
  useEffect(() => {
    if (!startPlaying && !playRequest) return
    setAwaitingPlay(true)
    if (playRequest) setPlaying(true)
    command('playVideo')
  }, [startPlaying, playRequest])

  // Timer local é fallback offline; mensagens do player atualizam o relógio quando chegam.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!playingRef.current) return
      if (Date.now() - lastRemoteRef.current < 250) return
      setCurrentTime((time) => {
        const next = time + 0.2
        const loop = activeLoopRef.current
        if (loop && next >= loop.end - 0.15) return loop.start
        return next
      })
    }, 200)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!duration || currentTime < duration) return
    if (activeLoop) { seek(activeLoop.start); return }
    if (modeRef.current === 'repeat') { seek(0); return }
    if (modeRef.current === 'auto' && (playingRef.current || awaitingRef.current)) { onEndedRef.current(); return }
    setPlaying(false)
    command('pauseVideo')
  }, [currentTime, duration, activeLoop])

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      let data: unknown = event.data
      if (typeof data === 'string') {
        try { data = JSON.parse(data) } catch { return }
      }
      if (isEmbedError(data)) { setBlocked(true); return }
      const info = (data as { info?: { currentTime?: number; duration?: number; playerState?: number } } | null)?.info
      if (!info) return
      lastRemoteRef.current = Date.now()
      if (typeof info.currentTime === 'number') setCurrentTime(info.currentTime)
      if (typeof info.duration === 'number') setDuration(info.duration)
      if (info.playerState === 1) { setPlaying(true); setAwaitingPlay(false) }
      else if (info.playerState === 2) { setPlaying(false); setAwaitingPlay(false) }
      else if (info.playerState === 0 && !awaitingRef.current) setPlaying(false)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])

  useEffect(() => subscribePedal((action) => {
    if (action === 'next') onNext()
    else if (action === 'prev') onPrev()
    else if (action === 'toggleChords') setHideChords((value) => !value)
  }), [onNext, onPrev])

  function persist(next: VideoLoop[]) {
    setLoops(next)
    saveLoops(storageId, next)
  }

  function announceInvalid() {
    setNotice('Início deve ser menor que Fim')
  }

  function safeMarks(): { start: number; end: number; clamped: boolean } | null {
    if (markA === null || markB === null || markB <= markA) {
      announceInvalid()
      return null
    }
    const knownEnd = durationRef.current > 0 ? durationRef.current : markB
    const end = Math.min(markB, knownEnd)
    return { start: markA, end, clamped: end < markB }
  }

  function play() {
    command('playVideo')
    setPlaying(true)
    setAwaitingPlay(false)
  }

  function pause() {
    command('pauseVideo')
    setPlaying(false)
  }

  function activate(loop: VideoLoop) {
    setActiveLoopId(loop.id)
    if (loop.sectionKey) setActiveSectionKey(loop.sectionKey)
    seek(loop.start)
    play()
  }

  function scrollToSection(section: SongSection) {
    const el = lyricsRef.current
    if (!el) return
    const lines = transposed.split('\n')
    let seen = 0
    let index = -1
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].trim() !== `[${section.name}]`) continue
      seen += 1
      if (seen === section.occurrence) { index = i; break }
    }
    if (index < 0) return
    const scrollable = el.scrollHeight - el.clientHeight
    if (scrollable <= 0) return
    el.scrollTop = Math.max(0, Math.min(scrollable, (index / Math.max(1, lines.length - 1)) * scrollable))
  }

  function selectSection(section: SongSection) {
    setActiveSectionKey(section.key)
    scrollToSection(section)
    const existing = loops.find((loop) => loop.sectionKey === section.key)
    if (existing) { activate(existing); return }
    if (markA === null || markB === null) {
      setNotice('Marque Início e Fim para salvar esta parte')
      return
    }
    if (markB <= markA) { announceInvalid(); return }
    const marks = safeMarks()
    if (!marks) return
    const next = createLoop(loops, marks.start, marks.end, {
      id: nextLoopId(), label: section.label, sectionKey: section.key,
    })
    const created = next[next.length - 1]
    persist(next)
    setMarkA(null)
    setMarkB(null)
    setNotice(marks.clamped ? 'Fim limitado ao final do vídeo' : '')
    setActiveLoopId(created.id)
    seek(created.start)
    play()
  }

  function createSelectedLoop() {
    const marks = safeMarks()
    if (!marks) return
    const next = createLoop(loops, marks.start, marks.end, { id: nextLoopId() })
    const created = next[next.length - 1]
    persist(next)
    setMarkA(null)
    setMarkB(null)
    setNotice(marks.clamped ? 'Fim limitado ao final do vídeo' : '')
    setActiveLoopId(created.id)
    seek(created.start)
  }

  const offset = displayKey ? (semitoneOf(displayKey) - semitoneOf(song.key) + 12) % 12 : 0
  const transposed = transposeSheet(song.content, offset, song.key)
  const sheetLines = useMemo(() => parseSheet(transposed).length, [transposed])
  const loopProgress = activeLoop && activeLoop.end > activeLoop.start
    ? clamp((currentTime - activeLoop.start) / (activeLoop.end - activeLoop.start), 0, 1)
    : 0
  const currentLine = sheetLines ? Math.min(sheetLines - 1, Math.floor(loopProgress * sheetLines)) : 0
  const videoUnavailable = !videoId || blocked

  return <div className="card mb-4 p-3">
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <Button size="sm" aria-label="Pedal" aria-pressed={pedal === 'on'}
        variant={pedal === 'on' ? 'primary' : 'secondary'}
        onClick={() => { void togglePedal().then(setPedal) }}>Pedal {pedal === 'on' ? '✓' : ''}</Button>
      <Button size="sm" aria-label="Anterior" onClick={onPrev}><SkipBack size={14} /> Anterior</Button>
      <Button size="sm" aria-label="Próximo" onClick={onNext}>Próximo</Button>
      <Button size="sm" aria-label="Letra" aria-pressed={showLyrics}
        variant={showLyrics ? 'primary' : 'secondary'}
        onClick={() => setShowLyrics((value) => !value)}>Letra</Button>
      {(['off', 'repeat', 'auto'] as const).map((value) => (
        <Button key={value} size="sm" aria-label={value === 'off' ? 'Normal' : value === 'repeat' ? 'Repetir' : 'Automático'}
          aria-pressed={mode === value} variant={mode === value ? 'primary' : 'secondary'}
          onClick={() => onModeChange(value)}>
          {value === 'off' ? 'Normal' : value === 'repeat' ? 'Repetir' : 'Automático'}
        </Button>
      ))}
      <Select aria-label="Tom" value={displayKey} onChange={(event) => setDisplayKey(event.target.value)} className="!w-28 !py-1 !text-xs">
        <option value="">Tom original</option>
        {KEYS.map((key, position) => <option key={position} value={key}>{key}</option>)}
      </Select>
      <Button size="sm" aria-label="Cifras" aria-pressed={!hideChords} onClick={() => setHideChords((value) => !value)}>
        {hideChords ? 'Só Letra' : 'Cifras'}
      </Button>
      <Button size="sm" aria-label="Metrônomo" aria-pressed={showMetronome}
        onClick={() => setShowMetronome((value) => !value)}>Metrônomo</Button>
      <span className="ml-auto font-mono text-xs text-muted">{formatTime(currentTime)}{duration ? ` / ${formatTime(duration)}` : ''}</span>
    </div>

    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        {videoId && !blocked ? <iframe
          ref={iframeRef}
          className="aspect-video w-full rounded-md border border-border"
          src={youtubeEmbedUrl(videoId, window.location.origin, false, false)}
          title={song.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        /> : <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-md border border-border bg-surface text-center text-sm text-muted">
          <span>{blocked ? 'Vídeo bloqueado para incorporação' : 'Vídeo sem ID do YouTube'}</span>
          {song.youtubeUrl && <a aria-label="Abrir vídeo em nova aba" className="link" href={song.youtubeUrl} target="_blank" rel="noreferrer">
            Assistir no YouTube <ExternalLink size={12} className="inline" />
          </a>}
        </div>}

        {videoId && !blocked && awaitingPlay && <button type="button" aria-label="Clique para reproduzir"
          className="mt-2 w-full rounded-md border border-accent bg-surface p-2 text-sm font-semibold text-accent"
          onClick={play}>Clique para reproduzir</button>}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" aria-label={playing ? 'Pausar' : 'Reproduzir'} onClick={() => playing ? pause() : play()}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </Button>
          <Button size="sm" aria-label="Início" onClick={() => setMarkA(currentTime)}>Início {markA !== null ? formatTime(markA) : ''}</Button>
          <Button size="sm" aria-label="Fim" onClick={() => setMarkB(currentTime)}>Fim {markB !== null ? formatTime(markB) : ''}</Button>
          <Button size="sm" aria-label="Criar Loop" aria-disabled={markA === null || markB === null || markB <= markA}
            onClick={createSelectedLoop}><Repeat2 size={14} /> Criar Loop</Button>
        </div>

        {notice && <p role="status" className="mt-2 text-xs font-semibold text-accent">{notice}</p>}

        {loops.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
          {loops.map((loop) => <div key={loop.id} className="flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1">
            <button type="button" aria-label={`Loop ${loop.label}`} aria-pressed={activeLoopId === loop.id}
              title="Ir para o início do trecho"
              className={`text-xs font-semibold ${activeLoopId === loop.id ? 'text-accent' : ''}`}
              onClick={() => activate(loop)}>
              {loop.label} {formatTime(loop.start)}–{formatTime(loop.end)}
            </button>
            <button type="button" aria-label="Parar" title="Parar loop" onClick={() => setActiveLoopId(null)}>×</button>
            <button type="button" aria-label="Excluir trecho" title="Excluir trecho" onClick={() => {
              persist(deleteLoop(loops, loop.id))
              if (activeLoopId === loop.id) setActiveLoopId(null)
            }}><Trash2 size={12} /></button>
          </div>)}
        </div>}
      </div>

      <div>
        {sections.length > 0 && <SectionNavGrid
          sections={sections.map((section) => ({ name: section.name, line: section.occurrence, key: section.key, label: section.label }))}
          activeKey={activeSectionKey ?? undefined}
          compact
          opacity={sectionOpacity}
          onSelect={(item) => {
            const section = sections.find((candidate) => candidate.key === item.key)
            if (section) selectSection(section)
          }}
        />}

        {showMetronome && <div className="mb-3 rounded-md border border-border p-2 text-xs">
          Metrônomo · BPM {song.bpm || 120} · {song.timeSignature || '4/4'}
        </div>}

        <div className="mb-2 flex items-center gap-2">
          <Button size="sm" aria-label="Diminuir fonte" onClick={() => setFontSize((value) => Math.max(12, value - 1))}>−</Button>
          <Button size="sm" aria-label="Aumentar fonte" onClick={() => setFontSize((value) => Math.min(32, value + 1))}>+</Button>
          <span className="text-xs text-muted">Tom exibido: {displayKey || song.key} · {song.bpm || 120} · {song.timeSignature || '4/4'}</span>
        </div>
        <CurrentLineIndicator line={currentLine} show={Boolean(activeLoop)} />
        {showLyrics && <ChordSheet ref={lyricsRef} ariaLabel="Letra e Cifra" content={transposed} showChords={!hideChords}
          className="max-h-96 overflow-auto rounded-md border border-border bg-surface p-3 font-mono"
          style={{ fontSize: `${fontSize}px` }} />}
        {videoUnavailable && <p className="mt-2 text-xs text-muted">A cifra e os controles continuam disponíveis.</p>}
      </div>
    </div>
  </div>
}
