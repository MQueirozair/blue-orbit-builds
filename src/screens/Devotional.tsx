import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Heart, Star, Timer, NotebookPen, Sparkles, ChevronLeft, ChevronRight, Search, Play, Pause, RotateCcw, CheckCircle2, Flame, Bookmark, Wind, Volume2, VolumeX } from 'lucide-react'
import { Button, Card, Field, PageTitle, Select, Tabs, Textarea, useToast } from '../components/ui'
import { BIBLE_BOOKS, getChapter, isBookCached, allBooks, findBook, type BibleVerse } from '../lib/bible'
import { DEVOTIONALS, devotionalForDate, type DevotionalDay } from '../data/devotionals'
import { useTTS } from '../lib/useTTS'
import { verseOffsets, verseAtOffset } from '../lib/tts'

const LS = {
  favVerses: 'devotional_fav_verses',
  notes: 'devotional_notes',        // { [ref]: string }
  highlights: 'devotional_highlights', // { [ref]: color }
  streak: 'devotional_streak',     // { lastDate, count }
  readDays: 'devotional_read_days', // string[] of ISO dates
  journal: 'devotional_journal',   // {id,date,text}[]
  plan: 'devotional_plan',         // { planId, completed: string[] }
  medSessions: 'devotional_med_sessions',
  fontSize: 'devotional_font_size',
}

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback } catch { return fallback }
}
function save(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* ignore */ } }
function todayISO() { return new Date().toISOString().slice(0, 10) }

export default function Devotional() {
  const toast = useToast()
  const [tab, setTab] = useState('hoje')
  const [favVerses, setFavVerses] = useState<any[]>(() => load(LS.favVerses, []))
  const [notes, setNotes] = useState<Record<string, string>>(() => load(LS.notes, {}))
  const [highlights, setHighlights] = useState<Record<string, string>>(() => load(LS.highlights, {}))
  const [readDays, setReadDays] = useState<string[]>(() => load(LS.readDays, []))
  const [journal, setJournal] = useState<any[]>(() => load(LS.journal, []))
  const [medSessions, setMedSessions] = useState<number>(() => load(LS.medSessions, 0))
  const [fontSize, setFontSize] = useState<number>(() => load(LS.fontSize, 18))

  useEffect(() => save(LS.favVerses, favVerses), [favVerses])
  useEffect(() => save(LS.notes, notes), [notes])
  useEffect(() => save(LS.highlights, highlights), [highlights])
  useEffect(() => save(LS.readDays, readDays), [readDays])
  useEffect(() => save(LS.journal, journal), [journal])
  useEffect(() => save(LS.medSessions, medSessions), [medSessions])
  useEffect(() => save(LS.fontSize, fontSize), [fontSize])

  const streak = (() => {
    const sorted = [...readDays].sort()
    let count = 0
    const d = new Date()
    for (let i = 0; i < 365; i++) {
      const iso = new Date(d.getTime() - i * 86400000).toISOString().slice(0, 10)
      if (sorted.includes(iso)) count++
      else break
    }
    return count
  })()

  const tabs = [
    { id: 'hoje', label: 'Hoje' },
    { id: 'biblia', label: 'Bíblia' },
    { id: 'tempo', label: 'Tempo com Deus' },
    { id: 'meditacao', label: 'Meditação' },
    { id: 'estudo', label: 'Estudo' },
    { id: 'favoritos', label: 'Favoritos' },
  ]

  return <div>
    <PageTitle title="Devocional & Meditação" subtitle="Palavra de Deus para cada dia — 100% local, sem sair da página." />
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2 rounded-full bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-300 ring-1 ring-orange-500/20">
        <Flame size={14} /> Sequência: {streak} dia{streak !== 1 ? 's' : ''}
      </div>
      <div className="flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/20">
        <CheckCircle2 size={14} /> Lidos: {readDays.length}
      </div>
      <div className="flex items-center gap-2 rounded-full bg-purple-500/10 px-3 py-1.5 text-xs font-semibold text-purple-300 ring-1 ring-purple-500/20">
        <Star size={14} /> Favoritos: {favVerses.length}
      </div>
    </div>
    <Tabs tabs={tabs} value={tab} onChange={setTab} />
    {tab === 'hoje' && <HojeTab devotional={devotionalForDate()} readDays={readDays} setReadDays={setReadDays} favVerses={favVerses} setFavVerses={setFavVerses} toast={toast} />}
    {tab === 'biblia' && <BibliaTab favVerses={favVerses} setFavVerses={setFavVerses} notes={notes} setNotes={setNotes} highlights={highlights} setHighlights={setHighlights} fontSize={fontSize} setFontSize={setFontSize} toast={toast} />}
    {tab === 'tempo' && <TempoComDeusTab toast={toast} />}
    {tab === 'meditacao' && <MeditacaoTab medSessions={medSessions} setMedSessions={setMedSessions} favVerses={favVerses} toast={toast} />}
    {tab === 'estudo' && <EstudoTab notes={notes} setNotes={setNotes} readDays={readDays} journal={journal} setJournal={setJournal} toast={toast} />}
    {tab === 'favoritos' && <FavoritosTab favVerses={favVerses} setFavVerses={setFavVerses} readDays={readDays} medSessions={medSessions} toast={toast} />}
  </div>
}

function HojeTab({ devotional, readDays, setReadDays, favVerses, setFavVerses, toast }: any) {
  const today = todayISO()
  const read = readDays.includes(today)
  const fav = favVerses.some((f: any) => f.ref === devotional.reference)
  const tts = useTTS()
  const readText = `${devotional.title}. ${devotional.reference}. ${devotional.body}. Oração: ${devotional.prayer}. Para refletir: ${devotional.question}.`
  return <div className="grid gap-4 lg:grid-cols-3">
    <Card className="lg:col-span-2 space-y-4 p-6">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-orange-400"><Sparkles size={14} /> Devocional do dia — {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</div>
      <h2 className="text-2xl font-bold">{devotional.title}</h2>
      <p className="text-sm font-medium text-accent">{devotional.reference}</p>
      <p className="text-sm leading-relaxed">{devotional.body}</p>
      <div className="rounded-lg border border-border bg-bg/40 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Oração</p>
        <p className="mt-1 text-sm italic">{devotional.prayer}</p>
      </div>
      <div className="rounded-lg border border-border bg-bg/40 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Para refletir</p>
        <p className="mt-1 text-sm">{devotional.question}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant={read ? 'secondary' : 'primary'} onClick={() => {
          if (!read) { setReadDays([...readDays, today]); toast('success', 'Devocional marcado como lido.') }
          else { setReadDays(readDays.filter((d: string) => d !== today)); toast('info', 'Marcação removida.') }
        }}><CheckCircle2 size={15} /> {read ? 'Lido hoje' : 'Marcar como lido'}</Button>
        <Button variant="secondary" onClick={() => {
          if (fav) { setFavVerses(favVerses.filter((f: any) => f.ref !== devotional.reference)); toast('info', 'Removido dos favoritos.') }
          else { setFavVerses([{ id: `dev-${devotional.reference}`, ref: devotional.reference, text: devotional.body.slice(0, 120), book: devotional.title, addedAt: new Date().toISOString() }, ...favVerses]); toast('success', 'Salvo nos favoritos.') }
        }}><Star size={15} /> {fav ? 'Favoritado' : 'Favoritar'}</Button>
        {tts.supported && (
          <Button variant="secondary" onClick={() => tts.speaking ? (tts.paused ? tts.resume() : tts.pause()) : tts.speak(readText)}>
            {tts.speaking ? (tts.paused ? <><Play size={15} /> Continuar</> : <><Pause size={15} /> Pausar</>) : <><Volume2 size={15} /> Ler em voz alta</>}
          </Button>
        )}
        {tts.speaking && <Button variant="ghost" onClick={tts.cancel}><VolumeX size={15} /> Parar</Button>}
      </div>
    </Card>
    <div className="space-y-4">
      <Card className="p-5">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Sparkles size={14} className="text-accent" /> Versículo do dia</h3>
        <p className="text-sm italic">"{devotional.body.split('.')[0]}."</p>
        <p className="mt-2 text-xs text-muted">{devotional.reference}</p>
      </Card>
      <Card className="p-5">
        <h3 className="mb-2 text-sm font-semibold">Tema</h3>
        <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">{devotional.theme}</span>
        <p className="mt-3 text-xs text-muted">O devocional muda automaticamente a cada dia. Volte amanhã para uma nova reflexão.</p>
      </Card>
    </div>
  </div>
}

function BibliaTab({ favVerses, setFavVerses, notes, setNotes, highlights, setHighlights, fontSize, setFontSize, toast }: any) {
  const tts = useTTS()
  const [readingVerse, setReadingVerse] = useState<number | null>(null)
  const [selectedBook, setSelectedBook] = useState('Salmos')
  const [selectedChapter, setSelectedChapter] = useState(23)
  const [verses, setVerses] = useState<BibleVerse[]>([])
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [offlineReady, setOfflineReady] = useState(false)
  const [noteRef, setNoteRef] = useState<string | null>(null)
  const currentBook = findBook(selectedBook)
  const all = allBooks()

  useEffect(() => {
    if (!currentBook) return
    let cancelled = false
    setLoading(true)
    setOfflineReady(isBookCached(currentBook.abbr))
    getChapter(currentBook.abbr, selectedChapter).then((data) => {
      if (!cancelled) { setVerses(data); setOfflineReady(isBookCached(currentBook.abbr)) }
    }).catch(() => { if (!cancelled) setVerses([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [selectedBook, selectedChapter])

  useEffect(() => { tts.cancel(); setReadingVerse(null) }, [selectedBook, selectedChapter])

  const favId = (v: number) => `${currentBook?.abbr}-${selectedChapter}-${v}`
  const isFav = (v: number) => favVerses.some((f: any) => f.id === favId(v))
  const toggleFav = (v: number, text: string) => {
    if (!currentBook) return
    const id = favId(v)
    if (isFav(v)) { setFavVerses(favVerses.filter((f: any) => f.id !== id)); toast('info', 'Removido dos favoritos.') }
    else { setFavVerses([{ id, book: currentBook.name, bookAbbr: currentBook.abbr, chapter: selectedChapter, verse: v, text, addedAt: new Date().toISOString() }, ...favVerses]); toast('success', 'Versículo salvo.') }
  }
  const filtered = verses.filter((v) => !searchTerm || v.text.toLowerCase().includes(searchTerm.toLowerCase()))
  const readChapter = () => {
    if (verses.length === 0) { toast('info', 'Carregue um capítulo primeiro.'); return }
    const offsets = verseOffsets(verses.map((v: any) => ({ verse: v.verse, text: v.text })))
    setReadingVerse(verses[0].verse)
    const text = verses.map((v: any) => `${v.verse}. ${v.text}`).join(' ')
    tts.speak(text, {
      onBoundary: (ci) => { const v = verseAtOffset(offsets, ci); if (v !== null) setReadingVerse(v) },
      onEnd: () => setReadingVerse(null),
      onError: () => setReadingVerse(null),
    })
  }
  const stopReading = () => { tts.cancel(); setReadingVerse(null) }
  const handlePrev = () => { if (selectedChapter > 1) setSelectedChapter(selectedChapter - 1) }
  const handleNext = () => { if (currentBook && selectedChapter < currentBook.chapters) setSelectedChapter(selectedChapter + 1) }

  return <div className="space-y-4">
    <Card className="p-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Select label="Livro" value={selectedBook} onChange={(e) => { setSelectedBook(e.target.value); setSelectedChapter(1); setVerses([]) }}>
          <optgroup label="Antigo Testamento">{BIBLE_BOOKS['Antigo Testamento'].map((b) => <option key={b.abbr} value={b.name}>{b.name} ({b.chapters} cap.)</option>)}</optgroup>
          <optgroup label="Novo Testamento">{BIBLE_BOOKS['Novo Testamento'].map((b) => <option key={b.abbr} value={b.name}>{b.name} ({b.chapters} cap.)</option>)}</optgroup>
        </Select>
        <div>
          <label className="mb-1 block text-sm font-medium">Capítulo</label>
          <div className="flex gap-2">
            <Button size="sm" onClick={handlePrev} disabled={selectedChapter === 1}><ChevronLeft size={14} /></Button>
            <input type="number" min={1} max={currentBook?.chapters || 1} value={selectedChapter} onChange={(e) => setSelectedChapter(Math.max(1, Math.min(currentBook?.chapters || 1, Number(e.target.value) || 1)))} className="field w-20 text-center" />
            <Button size="sm" onClick={handleNext} disabled={!currentBook || selectedChapter >= (currentBook?.chapters || 1)}><ChevronRight size={14} /></Button>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Tamanho da fonte</label>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setFontSize(Math.max(12, fontSize - 2))}>A-</Button>
            <span className="self-center text-xs text-muted">{fontSize}px</span>
            <Button size="sm" onClick={() => setFontSize(Math.min(28, fontSize + 2))}>A+</Button>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Search size={14} className="text-muted" />
        <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Buscar no capítulo..." className="field flex-1" />
        <span className={`rounded-full px-2 py-1 text-xs ${offlineReady ? 'bg-emerald-500/10 text-emerald-300' : 'bg-zinc-700/40 text-zinc-400'}`}>{offlineReady ? 'Offline' : 'Online'}</span>
      </div>
    </Card>

    {loading && <Card className="p-8 text-center text-muted">Carregando capítulo...</Card>}

    {!loading && verses.length > 0 && (
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{selectedBook} {selectedChapter}</h2>
          <div className="flex items-center gap-2">
            {tts.supported && (
              <Button size="sm" variant={tts.speaking ? 'primary' : 'secondary'} onClick={() => tts.speaking ? (tts.paused ? tts.resume() : tts.pause()) : readChapter()}>
                {tts.speaking ? (tts.paused ? <><Play size={14} /> Continuar</> : <><Pause size={14} /> Pausar</>) : <><Volume2 size={14} /> Ler</>}
              </Button>
            )}
            {tts.speaking && <Button size="sm" onClick={stopReading}><VolumeX size={14} /></Button>}
            <span className="text-xs text-muted">{filtered.length} versículo{filtered.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
        <div className="space-y-3" style={{ fontSize }}>
          {filtered.map((v) => {
            const ref = `${selectedBook} ${selectedChapter}:${v.verse}`
            const color = highlights[ref]
            return <div key={v.verse} className={`flex gap-3 rounded-lg p-2 transition-colors ${color ? `bg-${color}-500/10` : 'hover:bg-bg/40'} ${readingVerse === v.verse ? 'ring-2 ring-accent/60 bg-accent/5' : ''}`}>
              <span className="w-8 shrink-0 text-right text-sm font-bold text-accent">{v.verse}</span>
              <p className="flex-1 leading-relaxed">{v.text}</p>
              <div className="flex shrink-0 gap-1">
                <button title="Favoritar" onClick={() => toggleFav(v.verse, v.text)} className={`rounded p-1 ${isFav(v.verse) ? 'text-amber-400' : 'text-muted hover:text-amber-400'}`}><Star size={14} fill={isFav(v.verse) ? 'currentColor' : 'none'} /></button>
                <button title="Anotar" onClick={() => setNoteRef(ref)} className={`rounded p-1 ${notes[ref] ? 'text-blue-400' : 'text-muted hover:text-blue-400'}`}><NotebookPen size={14} /></button>
              </div>
            </div>
          })}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
          <Button size="sm" onClick={handlePrev} disabled={selectedChapter === 1}><ChevronLeft size={14} /> Anterior</Button>
          <Button size="sm" onClick={handleNext} disabled={!currentBook || selectedChapter >= (currentBook?.chapters || 1)}>Próximo <ChevronRight size={14} /></Button>
        </div>
      </Card>
    )}

    {!loading && verses.length === 0 && selectedBook && (
      <Card className="p-6 text-center text-muted">
        <p>Capítulo não disponível offline. Conecte-se à internet uma vez para carregar este livro.</p>
      </Card>
    )}

    {noteRef && (
      <Card className="p-4">
        <h3 className="mb-2 text-sm font-semibold">Anotação — {noteRef}</h3>
        <Textarea rows={4} value={notes[noteRef] || ''} onChange={(e) => setNotes({ ...notes, [noteRef]: e.target.value })} placeholder="Escreva sua reflexão..." />
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="primary" onClick={() => { setNoteRef(null); toast('success', 'Anotação salva.') }}>Salvar</Button>
          <Button size="sm" onClick={() => setNoteRef(null)}>Fechar</Button>
        </div>
      </Card>
    )}
  </div>
}

function MeditacaoTab({ medSessions, setMedSessions, favVerses, toast }: any) {
  const [duration, setDuration] = useState(10)
  const [remaining, setRemaining] = useState(10 * 60)
  const [running, setRunning] = useState(false)
  const [phase, setPhase] = useState<'inhale' | 'hold' | 'exhale'>('inhale')
  const intervalRef = useRef<number | null>(null)
  const breathRef = useRef<number | null>(null)

  useEffect(() => { setRemaining(duration * 60) }, [duration])

  useEffect(() => {
    if (running) {
      intervalRef.current = window.setInterval(() => {
        setRemaining((r) => {
          if (r <= 1) { setRunning(false); setMedSessions(medSessions + 1); toast('success', 'Meditação concluída. Paz!'); return 0 }
          return r - 1
        })
      }, 1000)
    } else if (intervalRef.current) {
      window.clearInterval(intervalRef.current)
    }
    return () => { if (intervalRef.current) window.clearInterval(intervalRef.current) }
  }, [running])

  useEffect(() => {
    if (running) {
      const cycle = () => {
        setPhase('inhale')
        breathRef.current = window.setTimeout(() => {
          setPhase('hold')
          breathRef.current = window.setTimeout(() => {
            setPhase('exhale')
            breathRef.current = window.setTimeout(cycle, 6000)
          }, 4000)
        }, 4000)
      }
      cycle()
    } else {
      if (breathRef.current) window.clearTimeout(breathRef.current)
      setPhase('inhale')
    }
    return () => { if (breathRef.current) window.clearTimeout(breathRef.current) }
  }, [running])

  const mins = Math.floor(remaining / 60)
  const secs = remaining % 60
  const verse = favVerses[0] || { text: 'Aquietai-vos e sabei que eu sou Deus. (Salmos 46:10)', ref: 'Salmos 46:10' }

  return <div className="grid gap-4 lg:grid-cols-2">
    <Card className="flex flex-col items-center gap-6 p-8">
      <h2 className="text-lg font-bold">Meditação & Respiração</h2>
      <div className={`flex h-40 w-40 items-center justify-center rounded-full border-4 transition-all duration-1000 ${phase === 'inhale' ? 'scale-110 border-accent bg-accent/10' : phase === 'hold' ? 'scale-110 border-amber-400 bg-amber-400/10' : 'scale-90 border-blue-400 bg-blue-400/10'}`}>
        <span className="text-sm font-semibold uppercase tracking-wide text-muted">{phase === 'inhale' ? 'Inspire' : phase === 'hold' ? 'Segure' : 'Expire'}</span>
      </div>
      <div className="text-4xl font-bold tabular-nums">{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</div>
      <div className="flex items-center gap-2">
        {[5, 10, 15, 20, 30].map((d) => <Button key={d} size="sm" variant={duration === d ? 'primary' : 'secondary'} onClick={() => { setDuration(d); setRunning(false) }}>{d}min</Button>)}
      </div>
      <div className="flex gap-2">
        <Button variant="primary" onClick={() => setRunning(!running)}>{running ? <><Pause size={15} /> Pausar</> : <><Play size={15} /> Iniciar</>}</Button>
        <Button onClick={() => { setRunning(false); setRemaining(duration * 60) }}><RotateCcw size={15} /> Reiniciar</Button>
      </div>
      <p className="text-xs text-muted">Sessões concluídas: {medSessions}</p>
    </Card>
    <div className="space-y-4">
      <Card className="p-6">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Wind size={14} className="text-accent" /> Versículo para meditar</h3>
        <p className="text-base italic leading-relaxed">"{verse.text}"</p>
        <p className="mt-2 text-xs text-muted">{verse.ref || verse.book}</p>
      </Card>
      <Card className="p-6">
        <h3 className="mb-2 text-sm font-semibold">Como usar</h3>
        <ul className="space-y-1 text-xs text-muted">
          <li>• Escolha uma duração e clique em Iniciar.</li>
          <li>• Siga o ritmo da respiração: inspire 4s, segure 4s, expire 6s.</li>
          <li>• Medite no versículo exibido. Repita-o em voz baixa.</li>
          <li>• Ao terminar, anote no Estudo o que Deus falou.</li>
        </ul>
      </Card>
    </div>
  </div>
}

function EstudoTab({ notes, setNotes, readDays, journal, setJournal, toast }: any) {
  const [entry, setEntry] = useState('')
  const addEntry = () => {
    if (!entry.trim()) return
    setJournal([{ id: Date.now().toString(), date: new Date().toISOString(), text: entry.trim() }, ...journal])
    setEntry('')
    toast('success', 'Entrada salva no diário.')
  }
  const noteEntries = Object.entries(notes).filter(([, v]) => (v as string).trim())
  return <div className="grid gap-4 lg:grid-cols-2">
    <Card className="p-5">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><NotebookPen size={14} className="text-accent" /> Diário espiritual</h3>
      <Textarea rows={4} value={entry} onChange={(e) => setEntry(e.target.value)} placeholder="O que Deus falou com você hoje?" />
      <div className="mt-2"><Button variant="primary" onClick={addEntry}>Salvar entrada</Button></div>
      <div className="mt-4 space-y-2 max-h-80 overflow-y-auto">
        {journal.length === 0 && <p className="text-xs text-muted">Nenhuma entrada ainda.</p>}
        {journal.map((j: any) => (
          <div key={j.id} className="rounded-lg border border-border bg-bg/40 p-3">
            <p className="text-[10px] uppercase tracking-wide text-muted">{new Date(j.date).toLocaleString('pt-BR')}</p>
            <p className="mt-1 text-sm">{j.text}</p>
          </div>
        ))}
      </div>
    </Card>
    <Card className="p-5">
      <h3 className="mb-3 text-sm font-semibold">Anotações por versículo</h3>
      {noteEntries.length === 0 && <p className="text-xs text-muted">Nenhuma anotação ainda. Use o ícone 📝 na Bíblia.</p>}
      <div className="space-y-2 max-h-80 overflow-y-auto">
        {noteEntries.map(([ref, text]) => (
          <div key={ref} className="rounded-lg border border-border bg-bg/40 p-3">
            <p className="text-xs font-semibold text-accent">{ref}</p>
            <p className="mt-1 text-sm">{text as string}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 border-t border-border pt-4">
        <h3 className="mb-2 text-sm font-semibold">Plano de leitura — 7 dias (Salmos)</h3>
        <div className="grid grid-cols-7 gap-1">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => {
            const key = `plan_day_${d}`
            const done = readDays.includes(key)
            return <button key={d} onClick={() => {
              const next = done ? readDays.filter((x: string) => x !== key) : [...readDays, key]
              // reuse readDays storage via separate key
              try { localStorage.setItem('devotional_plan_days', JSON.stringify(next)) } catch {}
            }} className={`flex h-10 items-center justify-center rounded text-xs font-bold ${done ? 'bg-emerald-500 text-white' : 'bg-bg/60 text-muted'}`}>{d}</button>
          })}
        </div>
        <p className="mt-2 text-[10px] text-muted">Marque os dias conforme for lendo os Salmos.</p>
      </div>
    </Card>
  </div>
}

function FavoritosTab({ favVerses, setFavVerses, readDays, medSessions, toast }: any) {
  const remove = (id: string) => { setFavVerses(favVerses.filter((f: any) => f.id !== id)); toast('info', 'Removido.') }
  const open = (fav: any) => { window.location.href = `/devotional?book=${encodeURIComponent(fav.book)}&chapter=${fav.chapter}` }
  return <div className="space-y-4">
    <Card className="p-5">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Star size={14} className="text-amber-400" /> Versículos favoritos ({favVerses.length})</h3>
      {favVerses.length === 0 && <p className="text-xs text-muted">Nenhum favorito ainda. Toque na estrela ⭐ na Bíblia.</p>}
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {favVerses.map((fav: any) => (
          <div key={fav.id} className="flex gap-3 rounded-lg border border-border bg-bg/40 p-3">
            <div className="flex-1">
              <p className="text-xs font-semibold text-accent">{fav.book} {fav.chapter}:{fav.verse}</p>
              <p className="mt-1 text-sm">{fav.text}</p>
            </div>
            <button onClick={() => remove(fav.id)} className="text-muted hover:text-red-400"><Star size={14} /></button>
          </div>
        ))}
      </div>
    </Card>
    <div className="grid gap-4 sm:grid-cols-3">
      <Card className="p-4 text-center">
        <Flame size={20} className="mx-auto text-orange-400" />
        <p className="mt-2 text-2xl font-bold">{readDays.filter((d: string) => !d.startsWith('plan_')).length}</p>
        <p className="text-xs text-muted">Devocionais lidos</p>
      </Card>
      <Card className="p-4 text-center">
        <Timer size={20} className="mx-auto text-blue-400" />
        <p className="mt-2 text-2xl font-bold">{medSessions}</p>
        <p className="text-xs text-muted">Sessões de meditação</p>
      </Card>
      <Card className="p-4 text-center">
        <Bookmark size={20} className="mx-auto text-purple-400" />
        <p className="mt-2 text-2xl font-bold">{favVerses.length}</p>
        <p className="text-xs text-muted">Versículos favoritos</p>
      </Card>
    </div>
    <Card className="p-4">
      <Link to="/bible" className="text-sm text-accent hover:underline">Abrir Bíblia completa em página dedicada →</Link>
    </Card>
  </div>
}

const PASSAGES = [
  { id: 'ps23', title: 'O Senhor é meu pastor', book: 'Salmos', chapter: 23, from: 1, to: 6 },
  { id: 'ps46', title: 'Aquietai-vos', book: 'Salmos', chapter: 46, from: 10, to: 10 },
  { id: 'ps91', title: 'A sombra do Altíssimo', book: 'Salmos', chapter: 91, from: 1, to: 2 },
  { id: 'is40', title: 'Os que esperam no Senhor', book: 'Isaías', chapter: 40, from: 28, to: 31 },
  { id: 'mt11', title: 'Vinde a mim', book: 'Mateus', chapter: 11, from: 28, to: 30 },
  { id: 'jo14', title: 'A paz vos deixo', book: 'João', chapter: 14, from: 27, to: 27 },
  { id: 'fl4', title: 'A paz que excede todo entendimento', book: 'Filipenses', chapter: 4, from: 6, to: 7 },
  { id: 'pe5', title: 'Lançai sobre ele a vossa ansiedade', book: '1 Pedro', chapter: 5, from: 7, to: 7 },
  { id: 'rm8', title: 'Todas as coisas cooperam para o bem', book: 'Romanos', chapter: 8, from: 28, to: 28 },
  { id: 'jr29', title: 'Pensamentos de paz', book: 'Jeremias', chapter: 29, from: 11, to: 11 },
  { id: 'pv3', title: 'Confia no Senhor', book: 'Provérbios', chapter: 3, from: 5, to: 6 },
]

const PHASES = ['Preparar', 'Ler', 'Meditar', 'Orar', 'Descansar']

function TempoComDeusTab({ toast }: any) {
  const tts = useTTS()
  const [passageId, setPassageId] = useState(PASSAGES[0].id)
  const passage = PASSAGES.find((p) => p.id === passageId) || PASSAGES[0]
  const [verses, setVerses] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [phase, setPhase] = useState(0)
  const [running, setRunning] = useState(false)
  const [remaining, setRemaining] = useState(120)
  const [breath, setBreath] = useState<'inhale' | 'hold' | 'exhale'>('inhale')
  const [reflection, setReflection] = useState('')
  const [sessions, setSessions] = useState<number>(() => { try { return JSON.parse(localStorage.getItem('tempo_com_deus_sessions') || '0') } catch { return 0 } })
  const timerRef = useRef<number | null>(null)
  const breathRef = useRef<number | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setVerses([])
    getChapter(passage.book, passage.chapter).then((data) => {
      if (cancelled) return
      const filtered = data.filter((v: any) => v.verse >= passage.from && v.verse <= passage.to)
      setVerses(filtered.length ? filtered : data.slice(passage.from - 1, passage.to))
    }).catch(() => { if (!cancelled) setVerses([]) }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [passage.book, passage.chapter, passage.from, passage.to])

  const passageText = verses.map((v: any) => `${v.verse}. ${v.text}`).join(' ')
  const reference = `${passage.book} ${passage.chapter}:${passage.from}${passage.to !== passage.from ? '-' + passage.to : ''}`

  const stopAll = () => {
    tts.cancel()
    setRunning(false)
    if (timerRef.current) window.clearInterval(timerRef.current)
    if (breathRef.current) window.clearTimeout(breathRef.current)
    setBreath('inhale')
  }

  const startPhaseTimer = (seconds: number) => {
    setRemaining(seconds)
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) { if (timerRef.current) window.clearInterval(timerRef.current); return 0 }
        return r - 1
      })
    }, 1000)
  }

  const startBreath = () => {
    const cycle = () => {
      setBreath('inhale')
      breathRef.current = window.setTimeout(() => {
        setBreath('hold')
        breathRef.current = window.setTimeout(() => {
          setBreath('exhale')
          breathRef.current = window.setTimeout(cycle, 6000)
        }, 4000)
      }, 4000)
    }
    cycle()
  }

  const goPhase = (next: number) => {
    stopAll()
    setPhase(next)
    if (next === 1) {
      if (passageText) tts.speak(passageText)
    } else if (next === 2) {
      startBreath()
      startPhaseTimer(120)
    } else if (next === 4) {
      startPhaseTimer(60)
    }
  }

  const finish = () => {
    stopAll()
    const n = sessions + 1
    setSessions(n)
    try { localStorage.setItem('tempo_com_deus_sessions', JSON.stringify(n)) } catch {}
    if (reflection.trim()) {
      try {
        const prev = JSON.parse(localStorage.getItem('devotional_journal') || '[]')
        prev.unshift({ id: Date.now().toString(), date: new Date().toISOString(), text: `[Tempo com Deus — ${reference}] ${reflection.trim()}` })
        localStorage.setItem('devotional_journal', JSON.stringify(prev.slice(0, 50)))
      } catch {}
    }
    toast('success', 'Tempo com Deus concluído. Paz!')
    setPhase(0)
    setReflection('')
  }

  useEffect(() => () => stopAll(), [])

  const mins = Math.floor(remaining / 60)
  const secs = remaining % 60

  return <div className="grid gap-4 lg:grid-cols-3">
    <Card className="lg:col-span-2 space-y-4 p-6">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent"><Heart size={14} /> Tempo com Deus — Lectio Divina</div>
      <p className="text-sm text-muted">Um tempo de silêncio, leitura da Palavra, meditação e oração. Escolha uma passagem e siga os passos.</p>

      <div>
        <label className="mb-1 block text-sm font-medium">Passagem</label>
        <Select value={passageId} onChange={(e) => { setPassageId(e.target.value); setPhase(0); stopAll() }}>
          {PASSAGES.map((p) => <option key={p.id} value={p.id}>{p.title} — {p.book} {p.chapter}</option>)}
        </Select>
      </div>

      {loading && <p className="text-sm text-muted">Carregando passagem...</p>}

      {!loading && verses.length > 0 && (
        <div className="rounded-lg border border-border bg-bg/40 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent">{reference}</p>
          <div className="space-y-2" style={{ fontSize: 18, lineHeight: 1.7 }}>
            {verses.map((v: any) => <p key={v.verse}><span className="mr-2 font-bold text-accent">{v.verse}</span>{v.text}</p>)}
          </div>
          {tts.supported && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => tts.speak(passageText)}><Volume2 size={14} /> Ler passagem</Button>
              <Button size="sm" variant="ghost" onClick={tts.cancel}><VolumeX size={14} /> Parar</Button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {PHASES.map((p, i) => (
          <button key={p} onClick={() => goPhase(i)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${phase === i ? 'bg-accent text-on-accent' : 'bg-bg/60 text-muted hover:text-white'}`}>
            {i + 1}. {p}
          </button>
        ))}
      </div>

      {phase === 0 && (
        <Card className="p-5">
          <h3 className="mb-2 text-sm font-semibold">1. Preparar — Pausar</h3>
          <p className="text-sm text-muted">Acalme o coração. Feche os olhos, respire fundo três vezes e entregue seus pensamentos a Deus.</p>
          <p className="mt-3 text-xs italic text-muted">“Aquietai-vos e sabei que eu sou Deus.” (Salmos 46:10)</p>
          <div className="mt-4"><Button variant="primary" onClick={() => goPhase(1)}>Começar a leitura</Button></div>
        </Card>
      )}

      {phase === 1 && (
        <Card className="p-5">
          <h3 className="mb-2 text-sm font-semibold">2. Ler — Lectio</h3>
          <p className="text-sm text-muted">Leia a passagem devagar, em voz alta se possível. Ouça a Palavra como se Deus a estivesse falando a você agora.</p>
          {tts.supported && <div className="mt-3 flex gap-2"><Button onClick={() => tts.speak(passageText)}><Play size={14} /> Ler em voz alta</Button><Button variant="ghost" onClick={tts.cancel}><VolumeX size={14} /> Parar</Button></div>}
          <div className="mt-4 flex gap-2">
            <Button variant="primary" onClick={() => goPhase(2)}>Já li, refletir</Button>
            <Button onClick={() => goPhase(0)}>Voltar</Button>
          </div>
        </Card>
      )}

      {phase === 2 && (
        <Card className="p-5 flex flex-col items-center gap-4">
          <h3 className="text-sm font-semibold">3. Meditar — Meditatio</h3>
          <p className="text-sm text-muted text-center">Repita a passagem em silêncio. Deixe uma palavra ou frase tocar seu coração.</p>
          <div className={`flex h-32 w-32 items-center justify-center rounded-full border-4 transition-all duration-1000 ${breath === 'inhale' ? 'scale-110 border-accent bg-accent/10' : breath === 'hold' ? 'scale-110 border-amber-400 bg-amber-400/10' : 'scale-90 border-blue-400 bg-blue-400/10'}`}>
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">{breath === 'inhale' ? 'Inspire' : breath === 'hold' ? 'Segure' : 'Expire'}</span>
          </div>
          <div className="text-3xl font-bold tabular-nums">{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</div>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => { if (running) { setRunning(false); if (breathRef.current) window.clearTimeout(breathRef.current); if (timerRef.current) window.clearInterval(timerRef.current) } else { setRunning(true); startBreath(); startPhaseTimer(remaining || 120) } }}>{running ? <><Pause size={15} /> Pausar</> : <><Play size={15} /> Iniciar</>}</Button>
            <Button onClick={() => { stopAll(); setRemaining(120) }}><RotateCcw size={15} /> Reiniciar</Button>
          </div>
          <div className="mt-2 flex gap-2">
            <Button onClick={() => goPhase(3)}>Orar</Button>
            <Button variant="ghost" onClick={() => goPhase(1)}>Voltar</Button>
          </div>
        </Card>
      )}

      {phase === 3 && (
        <Card className="p-5">
          <h3 className="mb-2 text-sm font-semibold">4. Orar — Oratio</h3>
          <p className="text-sm text-muted">Responda a Deus em oração. O que Ele está dizendo a você? O que você quer entregar a Ele?</p>
          <Textarea rows={4} value={reflection} onChange={(e) => setReflection(e.target.value)} placeholder="Escreva sua oração ou o que Deus falou..." className="mt-3" />
          <div className="mt-3 flex gap-2">
            <Button variant="primary" onClick={() => goPhase(4)}>Descansar</Button>
            <Button onClick={() => goPhase(2)}>Voltar</Button>
          </div>
        </Card>
      )}

      {phase === 4 && (
        <Card className="p-5 flex flex-col items-center gap-4">
          <h3 className="text-sm font-semibold">5. Descansar — Contemplatio</h3>
          <p className="text-sm text-muted text-center">Descanse na presença de Deus. Sem palavras, apenas esteja com Ele.</p>
          <div className="text-3xl font-bold tabular-nums">{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</div>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => { if (running) { setRunning(false); if (timerRef.current) window.clearInterval(timerRef.current) } else { setRunning(true); startPhaseTimer(remaining || 60) } }}>{running ? <><Pause size={15} /> Pausar</> : <><Play size={15} /> Iniciar silêncio</>}</Button>
          </div>
          <div className="mt-2 flex gap-2">
            <Button variant="primary" onClick={finish}>Concluir Tempo com Deus</Button>
            <Button variant="ghost" onClick={() => goPhase(3)}>Voltar</Button>
          </div>
        </Card>
      )}
    </Card>

    <div className="space-y-4">
      <Card className="p-5">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Sparkles size={14} className="text-accent" /> Sessões</h3>
        <p className="text-2xl font-bold">{sessions}</p>
        <p className="text-xs text-muted">Tempos com Deus concluídos</p>
      </Card>
      <Card className="p-5">
        <h3 className="mb-2 text-sm font-semibold">Como usar</h3>
        <ul className="space-y-1 text-xs text-muted">
          <li>• <strong>Preparar:</strong> acalme o coração e entregue seus pensamentos.</li>
          <li>• <strong>Ler:</strong> leia a passagem devagar; use a voz para ouvir.</li>
          <li>• <strong>Meditar:</strong> repita a Palavra; respire no ritmo.</li>
          <li>• <strong>Orar:</strong> responda a Deus e anote o que Ele falou.</li>
          <li>• <strong>Descansar:</strong> descanse em silêncio na presença de Deus.</li>
        </ul>
        <p className="mt-3 text-[10px] text-muted">Baseado na Lectio Divina (leitura divina), prática cristã de séculos.</p>
      </Card>
      <Card className="p-4">
        <Link to="/bible" className="text-sm text-accent hover:underline">Abrir Bíblia completa com voz →</Link>
      </Card>
    </div>
  </div>
}
