import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Activity, CircleAlert, Clock3, ExternalLink, Globe, Hand, Keyboard, Link2, Loader2, Play,
  RefreshCw, Save, Timer, Trash2, Wrench,
} from 'lucide-react'
import { useDb, store } from '../lib/store'
import { detectBpmFromFile, detectBpmOnline, TapTempo, type TapState } from '../lib/bpm'
import { CHORD_RE, KEYS, parseSheet } from '../lib/chords'
import { harmonicField, suggestKey } from '../lib/harmony'
import type { Song, SongStatus } from '../lib/types'
import EditorWorkspace from '../components/EditorWorkspace'
import { Button, Card, Field, PageTitle, Select, useToast } from '../components/ui'

const EXAMPLE = '[Intro]\n\n[Verso 1]\n\n[Refrão]\n'

function youtubeId(url: string): string | null {
  const match = /(?:v=|youtu\.be\/|embed\/|shorts\/|watch\?.*v=)([\w-]{11})/.exec(url)
  return match?.[1] ?? null
}

export default function NewSong() {
  const db = useDb()
  const nav = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const editId = params.get('id')
  const existing = useMemo(() => db.songs.find((s) => s.id === editId), [db.songs, editId])

  const [title, setTitle] = useState(existing?.title || '')
  const [artist, setArtist] = useState(existing?.artist || '')
  const [key, setKey] = useState(existing?.key || 'C')
  const [genre, setGenre] = useState(existing?.genre || 'Louvor')
  const [type, setType] = useState<'normal' | 'medley'>(existing?.type || 'normal')
  const [bpm, setBpm] = useState(String(existing?.bpm || ''))
  const [level, setLevel] = useState(existing?.level || 'Média')
  const [duration, setDuration] = useState(existing?.duration || '')
  const [language, setLanguage] = useState(existing?.language || 'Português')
  const [capo, setCapo] = useState(existing?.capo || 0)
  const [status, setStatus] = useState<SongStatus>(existing?.status || 'ready')
  const [timeSignature, setTimeSignature] = useState(existing?.timeSignature || '4/4')
  const [youtubeUrl, setYoutubeUrl] = useState(existing?.youtubeUrl || '')
  const [content, setContent] = useState(existing?.content || '')
  const [videoLoaded, setVideoLoaded] = useState(!!youtubeId(existing?.youtubeUrl || ''))
  const [playerKey, setPlayerKey] = useState(0)
  const audioRef = useRef<HTMLInputElement>(null)
  const tapRef = useRef(new TapTempo())
  const [tapState, setTapState] = useState<TapState>({ bpm: null, taps: 0, confident: false })
  const [detecting, setDetecting] = useState(false)
  const [bpmSource, setBpmSource] = useState('')
  const [bpmHint, setBpmHint] = useState<string | null>(null)

  const duplicate = title.trim() && db.songs.some((s) => s.id !== editId && s.title.trim().toLowerCase() === title.trim().toLowerCase() && s.artist.trim().toLowerCase() === artist.trim().toLowerCase())
  const sameTitleOtherArtist = title.trim() && db.songs.some((s) => s.id !== editId && s.title.trim().toLowerCase() === title.trim().toLowerCase() && s.artist.trim().toLowerCase() !== artist.trim().toLowerCase())
  const artists = useMemo(() => Array.from(new Set(db.songs.map((s) => s.artist).filter(Boolean))).sort(), [db.songs])
  const suggested = suggestKey(content, { keyHint: key })
  const invalidUrl = !!youtubeUrl && !/^https?:\/\//i.test(youtubeUrl)
  const canSave = !!title.trim() && !!content.trim() && !duplicate && !invalidUrl
  const videoId = youtubeId(youtubeUrl)
  const chordCount = useMemo(() => [...content.matchAll(CHORD_RE)].length, [content])
  const sectionCount = useMemo(() => parseSheet(content).filter((l) => l.kind === 'section').length, [content])

  function save() {
    if (!canSave) return
    const data = {
      title: title.trim(), artist: artist.trim(), key, genre, type, status,
      bpm: bpm ? Number(bpm) : undefined, timeSignature, capo,
      youtubeUrl: youtubeUrl.trim() || undefined, level, duration: duration.trim() || undefined,
      language, content,
    }
    let song: Song | null | undefined
    if (editId && existing) { store.updateSong(editId, data); song = existing }
    else song = store.addSong(data)
    if (!song) { toast('error', 'Não foi possível salvar: verifique o espaço no dispositivo.'); return }
    toast('success', editId ? 'Música atualizada.' : 'Música salva com sucesso.')
    nav(`/song?id=${song.id}`)
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function metronome() {
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctx()
      const beat = 60 / (Number(bpm) || 96)
      for (let i = 0; i < 4; i += 1) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain); gain.connect(ctx.destination)
        osc.frequency.value = i === 0 ? 1200 : 800
        gain.gain.value = 0.12
        osc.start(ctx.currentTime + i * beat)
        osc.stop(ctx.currentTime + i * beat + 0.05)
      }
      toast('info', 'Metrônomo: 4 batidas.')
    } catch { toast('error', 'Áudio indisponível neste navegador.') }
  }

  function applyBpm(value: number, source: string) {
    setBpm(String(value))
    setBpmSource(source)
    setBpmHint(null)
  }

  async function detectarBpm() {
    const cleanTitle = title.trim()
    if (!cleanTitle) { toast('error', 'Preencha o título para buscar o BPM automaticamente.'); return }
    setDetecting(true)
    setBpmHint(null)
    try {
      const match = await detectBpmOnline({ title: cleanTitle, artist: artist.trim() })
      if (match) {
        const provider = match.source === 'deezer' ? 'Deezer' : 'GetSongBPM'
        applyBpm(match.bpm, `${provider}${match.trackTitle ? ` · ${match.trackTitle}${match.trackArtist ? ` — ${match.trackArtist}` : ''}` : ''}`)
        toast('success', `BPM ${match.bpm} encontrado no ${provider}.`)
      } else {
        setBpmHint('As APIs grátis não conhecem o tempo desta música. Toque o ritmo no Tap ou escolha um arquivo de áudio.')
      }
    } catch (err) {
      toast('error', (err as Error).message)
    } finally {
      setDetecting(false)
    }
  }

  function tapTempo() {
    const state = tapRef.current.tap()
    setTapState(state)
    if (state.confident && state.bpm) applyBpm(state.bpm, 'Tap tempo')
    else if (state.taps === 1) toast('info', 'Toque junto com a música — 3 cliques já calculam o BPM.')
  }

  function resetTap() {
    tapRef.current.reset()
    setTapState({ bpm: null, taps: 0, confident: false })
  }

  return <div>
    <PageTitle title={editId ? 'Editar música' : 'Nova música'} subtitle="Preencha os dados e cole sua cifra com os acordes acima da letra."
      actions={<>
        {!content && <Button size="sm" variant="ghost" onClick={() => setContent(EXAMPLE)}>Inserir exemplo</Button>}
        <Button variant="primary" disabled={!canSave} onClick={save}><Save size={15} /> {editId ? 'Salvar alterações' : 'Salvar música'}</Button>
      </>} />

    <div className="grid gap-3 lg:grid-cols-4">
      <Card className="space-y-3 p-4">
        <h2 className="text-sm font-semibold">Informações da Música</h2>
        {duplicate && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-xs text-red-300">
          Já existe uma cifra com o mesmo título e artista — salvar criará outra versão.
        </div>}
        {sameTitleOtherArtist && !duplicate && <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-300">
          Existe uma cifra com o mesmo título, mas de outro artista.
        </div>}
        {!duplicate && !sameTitleOtherArtist && title.trim() && <p className="flex items-center gap-1 text-xs text-success"><CircleAlert size={12} /> Título livre — nenhuma cifra igual na biblioteca.</p>}

        <Field label="Título *" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome da música" />
        <Field label="Artista" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Intérprete ou compositor" list="artistList" />
        <datalist id="artistList">{artists.map((a) => <option key={a} value={a} />)}</datalist>

        <div className="grid grid-cols-2 gap-2">
          <Select label="Tom" value={key} onChange={(e) => setKey(e.target.value)}>{KEYS.map((k, i) => <option key={`${k}-${i}`} value={k}>{k}</option>)}</Select>
          <Field label="Gênero" value={genre} onChange={(e) => setGenre(e.target.value)} />
          <Select label="Tipo" value={type} onChange={(e) => setType(e.target.value as 'normal' | 'medley')}><option value="normal">Normal</option><option value="medley">Medley</option></Select>
          <Select label="Dificuldade" value={level} onChange={(e) => setLevel(e.target.value)}><option>Fácil</option><option>Média</option><option>Difícil</option></Select>
          <Select label="Capotraste" value={capo} onChange={(e) => setCapo(Number(e.target.value))}>{Array.from({ length: 13 }, (_, i) => <option key={i} value={i}>{i === 0 ? 'Sem capo' : `${i}ª casa`}</option>)}</Select>
          <Field label="Duração" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Ex.: 4:30" />
          <Select label="Idioma" value={language} onChange={(e) => setLanguage(e.target.value)}><option>Português</option><option>English</option><option>Español</option></Select>
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as SongStatus)}>
            <option value="draft">Rascunho</option><option value="ready">Pronta</option><option value="archived">Arquivada</option>
          </Select>
        </div>

        <div>
          <div className="flex items-end gap-2">
            <div className="flex-1"><Field label="BPM" type="number" min={20} max={400} value={bpm} onChange={(e) => setBpm(e.target.value)} placeholder="Ex.: 96" /></div>
            <Button size="sm" variant={tapState.taps > 0 ? 'primary' : 'secondary'} title="Tap tempo: clique no ritmo da música para descobrir o BPM" aria-label="Tap tempo" onClick={tapTempo}><Hand size={14} /> Tap</Button>
            <Button size="sm" variant="ghost" title="Alternar compasso" aria-label="Alternar compasso" onClick={() => setTimeSignature(timeSignature === '4/4' ? '3/4' : '4/4')}><Clock3 size={14} /></Button>
            <Button size="sm" variant="ghost" title="Ouvir 4 batidas no BPM" aria-label="Metrônomo" onClick={metronome}><Timer size={14} /></Button>
          </div>
          {tapState.taps > 0 && <p className="mt-1 flex items-center gap-2 text-[11px] text-muted">
            <span>Tap: {tapState.taps} clique(s){tapState.bpm ? ` · ${tapState.bpm} BPM` : ' · continue tocando'}</span>
            <button type="button" className="font-semibold text-accent hover:underline" onClick={resetTap}>limpar</button>
          </p>}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Select label="Compasso" value={timeSignature} onChange={(e) => setTimeSignature(e.target.value)}>
              {['2/2', '2/4', '3/4', '4/4', '6/8', '12/8'].map((t) => <option key={t}>{t}</option>)}
            </Select>
            <div className="flex items-end gap-2">
              <Button variant="secondary" className="flex-1" disabled={detecting} onClick={detectarBpm}>
                {detecting ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />}
                {detecting ? 'Buscando…' : 'Detectar BPM'}
              </Button>
              <Button size="sm" variant="ghost" title="Detectar BPM por um arquivo de áudio (fica no dispositivo)" aria-label="Detectar BPM pelo áudio" onClick={() => audioRef.current?.click()}><Activity size={14} /></Button>
            </div>
          </div>
          <p className="mt-1 text-[11px] text-muted">
            {bpmSource ? `BPM de ${bpmSource}` : 'Detecta pela internet (título + artista). Se não achar, use o Tap ou um arquivo de áudio.'}
          </p>
          {bpmHint && <p className="mt-1 flex flex-wrap items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-200">
            <span>{bpmHint}</span>
            <button type="button" className="font-semibold underline hover:no-underline" onClick={() => audioRef.current?.click()}>Escolher áudio</button>
          </p>}
          <input ref={audioRef} type="file" accept="audio/*" className="hidden" aria-label="Áudio para detectar BPM"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              try { applyBpm(await detectBpmFromFile(file), 'arquivo de áudio'); toast('success', 'BPM detectado no áudio.') }
              catch (err) { toast('error', `Não foi possível detectar: ${(err as Error).message}`) }
              e.target.value = ''
            }} />
        </div>

        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
          <p className="font-semibold text-emerald-300">{key} · {capo > 0 ? `capo na ${capo}ª casa` : 'sem capotraste'}</p>
          <p className="mt-1 text-muted">Campo harmônico: {harmonicField(key).map((e) => e.chord).join(' · ')}</p>
          {suggested && <button type="button" className="mt-1 font-semibold text-accent hover:underline"
            onClick={() => setKey(suggested.key)}>Usar tom detectado: {suggested.key} ({Math.round(suggested.confidence * 100)}%)</button>}
          <div className="mt-2 flex gap-2">
            <a href="/transpose" className="rounded-md border border-border px-2 py-1 hover:bg-white/5">Transpositor</a>
            <a href="/chords" className="rounded-md border border-border px-2 py-1 hover:bg-white/5">Acordes</a>
          </div>
        </div>
      </Card>

      <Card className="space-y-3 p-4">
        <h2 className="text-sm font-semibold">Vídeo do YouTube</h2>
        <Field label="Link do YouTube" value={youtubeUrl} onChange={(e) => { setYoutubeUrl(e.target.value); setVideoLoaded(false) }} placeholder="https://youtu.be/..." error={invalidUrl ? 'Informe uma URL válida começando com http(s).' : undefined} />
        {videoId && videoLoaded ? (
          <div className="aspect-video overflow-hidden rounded-lg border border-border bg-black">
            <iframe key={playerKey} title="Vídeo da música" className="h-full w-full" src={`https://www.youtube.com/embed/${videoId}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          </div>
        ) : (
          <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed border-border bg-bg/60">
            <Button variant="secondary" disabled={!videoId} onClick={() => setVideoLoaded(true)}><Play size={14} /> Carregar player</Button>
          </div>
        )}
        <Button variant="secondary" className="w-full" disabled={!videoId}
          onClick={() => window.open(`https://www.youtube.com/watch?v=${videoId}`, '_blank', 'noopener,noreferrer')}>
          <ExternalLink size={14} /> Abrir no YouTube
        </Button>
        <p className="text-xs text-muted">● {videoId ? (videoLoaded ? 'Player carregado' : 'Vídeo pronto — clique para carregar o player') : 'Nenhum vídeo informado'}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={!videoId} onClick={() => { setVideoLoaded(true); toast('info', 'Vídeo sincronizado com a música.') }}><Link2 size={13} /> Sincronizar</Button>
          <Button size="sm" variant="secondary" disabled={!videoId} onClick={() => { setPlayerKey((k) => k + 1); setVideoLoaded(true) }}><RefreshCw size={13} /> Recarregar</Button>
          <Button size="sm" variant="danger" disabled={!youtubeUrl} onClick={() => { setYoutubeUrl(''); setVideoLoaded(false) }}><Trash2 size={13} /> Remover</Button>
          <Button size="sm" variant="ghost" onClick={() => toast('info', `Diagnóstico: ${videoId ? (videoLoaded ? 'player ativo' : 'player pronto') : 'sem vídeo'} · ${chordCount} acordes · ${sectionCount} seções`)}><Wrench size={13} /> Diagnóstico</Button>
        </div>
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200/80">
          Dica: o player fica embutido e o editor continua funcionando offline — sem o vídeo, nada mais quebra.
        </p>
        <div className="border-t border-border pt-2">
          <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-muted"><Keyboard size={13} /> Atalhos</p>
          <ul className="space-y-0.5 text-[11px] text-muted">
            <li>Ctrl+S salvar · Ctrl+K comandos</li>
            <li>F11 palco · +/− transpor · Ctrl+P PDF</li>
          </ul>
        </div>
      </Card>

      <div className="lg:col-span-2">
        <EditorWorkspace value={content} onChange={setContent} songKey={key} />
      </div>
    </div>
  </div>
}
