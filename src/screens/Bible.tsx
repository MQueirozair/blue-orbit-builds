import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Search, Star, Bookmark, NotebookPen, Palette, Settings2, ChevronLeft, ChevronRight, Copy, Share2, History, ListChecks, Sparkles, X, Check, Plus, Trash2, Loader2, BookMarked, Sun, Moon, Volume2, VolumeX, Play, Pause } from 'lucide-react'
import { Button, Card, PageTitle, Select, useToast } from '../components/ui'
import { BIBLE_BOOKS, getChapter, isBookCached, getBookChapters, allBooks, findBook, type BibleVerse } from '../lib/bible'
import { useTTS } from '../lib/useTTS'
import { verseOffsets, verseAtOffset } from '../lib/tts'

const LS = {
  fav: 'bible_favorites_v2',
  notes: 'bible_notes_v2',
  highlights: 'bible_highlights_v2',
  bookmarks: 'bible_bookmarks_v2',
  history: 'bible_history_v2',
  plans: 'bible_plans_v2',
  fontSize: 'bible_font_size_v2',
  lineHeight: 'bible_line_height_v2',
  theme: 'bible_theme_v2',
}
const load = <T,>(k: string, f: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : f } catch { return f } }
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }

const HIGHLIGHT_COLORS = [
  { id: 'yellow', label: 'Amarelo', cls: 'bg-yellow-400/25' },
  { id: 'green', label: 'Verde', cls: 'bg-emerald-400/25' },
  { id: 'blue', label: 'Azul', cls: 'bg-sky-400/25' },
  { id: 'pink', label: 'Rosa', cls: 'bg-pink-400/25' },
  { id: 'orange', label: 'Laranja', cls: 'bg-orange-400/25' },
]

const READING_PLANS = [
  { id: 'nt90', name: 'Novo Testamento em 90 dias', desc: 'Leia o NT completo em 3 meses', chapters: buildPlanChapters('nt') },
  { id: 'ps30', name: 'Salmos em 30 dias', desc: '5 Salmos por dia', chapters: buildPlanChapters('ps') },
  { id: 'prov31', name: 'Provérbios em 31 dias', desc: '1 capítulo por dia', chapters: buildPlanChapters('prov') },
  { id: 'gospels', name: 'Os 4 Evangelhos', desc: 'Mateus, Marcos, Lucas e João', chapters: buildPlanChapters('gospels') },
]

function buildPlanChapters(kind: string): { book: string; chapter: number }[] {
  const ntBooks = ['Mateus','Marcos','Lucas','João','Atos','Romanos','1 Coríntios','2 Coríntios','Gálatas','Efésios','Filipenses','Colossenses','1 Tessalonicenses','2 Tessalonicenses','1 Timóteo','2 Timóteo','Tito','Filemom','Hebreus','Tiago','1 Pedro','2 Pedro','1 João','2 João','3 João','Judas','Apocalipse']
  const out: { book: string; chapter: number }[] = []
  if (kind === 'nt') { for (const b of ntBooks) { const bk = findBook(b); if (bk) for (let c = 1; c <= bk.chapters; c++) out.push({ book: b, chapter: c }) } }
  else if (kind === 'ps') { const bk = findBook('Salmos'); if (bk) for (let c = 1; c <= 150; c++) out.push({ book: 'Salmos', chapter: c }) }
  else if (kind === 'prov') { const bk = findBook('Provérbios'); if (bk) for (let c = 1; c <= 31; c++) out.push({ book: 'Provérbios', chapter: c }) }
  else if (kind === 'gospels') { for (const b of ['Mateus','Marcos','Lucas','João']) { const bk = findBook(b); if (bk) for (let c = 1; c <= bk.chapters; c++) out.push({ book: b, chapter: c }) } }
  return out
}

export default function Bible() {
  const toast = useToast()
  const tts = useTTS()
  const [readingVerse, setReadingVerse] = useState<number | null>(null)
  const [tab, setTab] = useState<'read' | 'search' | 'favorites' | 'notes' | 'plans' | 'history'>('read')
  const [selectedBook, setSelectedBook] = useState('Salmos')
  const [selectedChapter, setSelectedChapter] = useState(23)
  const [verses, setVerses] = useState<BibleVerse[]>([])
  const [loading, setLoading] = useState(false)
  const [offlineReady, setOfflineReady] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [favorites, setFavorites] = useState<any[]>(() => load(LS.fav, []))
  const [notes, setNotes] = useState<Record<string, string>>(() => load(LS.notes, {}))
  const [highlights, setHighlights] = useState<Record<string, string>>(() => load(LS.highlights, {}))
  const [bookmarks, setBookmarks] = useState<string[]>(() => load(LS.bookmarks, []))
  const [history, setHistory] = useState<{ book: string; chapter: number; at: string }[]>(() => load(LS.history, []))
  const [plans, setPlans] = useState<Record<string, string[]>>(() => load(LS.plans, {}))
  const [fontSize, setFontSize] = useState<number>(() => load(LS.fontSize, 18))
  const [lineHeight, setLineHeight] = useState<number>(() => load(LS.lineHeight, 1.7))
  const [theme, setTheme] = useState<'dark' | 'light'>(() => load(LS.theme, 'dark'))
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerTestament, setPickerTestament] = useState<'at' | 'nt'>('at')
  const [verseAction, setVerseAction] = useState<BibleVerse | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [noteRef, setNoteRef] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<{ book: string; chapter: number; verse: number; text: string }[]>([])
  const [searching, setSearching] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [verseOfDay, setVerseOfDay] = useState<{ book: string; chapter: number; verse: number; text: string } | null>(null)

  const currentBook = findBook(selectedBook)
  const all = allBooks()

  useEffect(() => save(LS.fav, favorites), [favorites])
  useEffect(() => save(LS.notes, notes), [notes])
  useEffect(() => save(LS.highlights, highlights), [highlights])
  useEffect(() => save(LS.bookmarks, bookmarks), [bookmarks])
  useEffect(() => save(LS.history, history), [history])
  useEffect(() => save(LS.plans, plans), [plans])
  useEffect(() => save(LS.fontSize, fontSize), [fontSize])
  useEffect(() => save(LS.lineHeight, lineHeight), [lineHeight])
  useEffect(() => save(LS.theme, theme), [theme])
  useEffect(() => { return () => tts.cancel() }, [])
  useEffect(() => { tts.cancel(); setReadingVerse(null) }, [selectedBook, selectedChapter])

  // Load chapter
  useEffect(() => {
    if (!currentBook) return
    let cancelled = false
    setLoading(true)
    setOfflineReady(isBookCached(currentBook.abbr))
    getChapter(currentBook.abbr, selectedChapter).then((data) => {
      if (!cancelled) { setVerses(data); setOfflineReady(isBookCached(currentBook.abbr)) }
    }).catch(() => { if (!cancelled) setVerses([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    // history
    const entry = { book: selectedBook, chapter: selectedChapter, at: new Date().toISOString() }
    setHistory((h) => [entry, ...h.filter((x) => !(x.book === selectedBook && x.chapter === selectedChapter))].slice(0, 30))
    return () => { cancelled = true }
  }, [selectedBook, selectedChapter])

  // Verse of the day
  useEffect(() => {
    const cached = load<any>('bible_vod', null)
    const today = new Date().toISOString().slice(0, 10)
    if (cached && cached.date === today) { setVerseOfDay(cached.v) ; return }
    // pick random from cached books
    const cachedBooks = all.filter((b) => isBookCached(b.abbr))
    if (cachedBooks.length === 0) return
    const b = cachedBooks[Math.floor(Math.random() * cachedBooks.length)]
    getChapter(b.abbr, 1).then((vs) => {
      if (vs.length === 0) return
      const v = vs[Math.floor(Math.random() * vs.length)]
      const obj = { book: b.name, chapter: 1, verse: v.verse, text: v.text }
      save('bible_vod', { date: today, v: obj })
      setVerseOfDay(obj)
    })
  }, [])

  const isFav = (v: number) => favorites.some((f: any) => f.id === `${currentBook?.abbr}-${selectedChapter}-${v}`)
  const toggleFav = (v: number, text: string) => {
    if (!currentBook) return
    const id = `${currentBook.abbr}-${selectedChapter}-${v}`
    if (isFav(v)) { setFavorites(favorites.filter((f: any) => f.id !== id)); toast('info', 'Removido dos favoritos.') }
    else { setFavorites([{ id, book: currentBook.name, bookAbbr: currentBook.abbr, chapter: selectedChapter, verse: v, text, addedAt: new Date().toISOString() }, ...favorites]); toast('success', 'Versículo salvo.') }
  }
  const removeFav = (id: string) => setFavorites(favorites.filter((f: any) => f.id !== id))
  const openFav = (fav: any) => { setSelectedBook(fav.book); setSelectedChapter(fav.chapter); setTab('read'); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  const refKey = (v: number) => `${selectedBook} ${selectedChapter}:${v}`
  const highlight = (v: number, color: string) => {
    const k = refKey(v)
    if (highlights[k] === color) { const { [k]: _, ...rest } = highlights; setHighlights(rest) }
    else setHighlights({ ...highlights, [k]: color })
  }
  const openNote = (v: number) => { const k = refKey(v); setNoteRef(k); setNoteDraft(notes[k] || '') }
  const saveNote = () => { if (!noteRef) return; setNotes({ ...notes, [noteRef]: noteDraft }); setNoteRef(null); toast('success', 'Anotação salva.') }
  const copyVerse = async (v: number, text: string) => {
    try { await navigator.clipboard.writeText(`${selectedBook} ${selectedChapter}:${v} — ${text}`); toast('success', 'Versículo copiado.') } catch { toast('error', 'Não foi possível copiar.') }
  }
  const shareVerse = async (v: number, text: string) => {
    const data = { title: `${selectedBook} ${selectedChapter}:${v}`, text: `${text} (${selectedBook} ${selectedChapter}:${v})` }
    if (navigator.share) { try { await navigator.share(data); return } catch {} }
    copyVerse(v, text)
  }

  const bookmarkKey = `${selectedBook}|${selectedChapter}`
  const isBookmarked = bookmarks.includes(bookmarkKey)
  const toggleBookmark = () => {
    setBookmarks(isBookmarked ? bookmarks.filter((b) => b !== bookmarkKey) : [bookmarkKey, ...bookmarks])
    toast('success', isBookmarked ? 'Marcador removido.' : 'Capítulo marcado.')
  }

  const handlePrev = () => { if (selectedChapter > 1) setSelectedChapter(selectedChapter - 1) }
  const handleNext = () => { if (currentBook && selectedChapter < currentBook.chapters) setSelectedChapter(selectedChapter + 1) }

  const filteredVerses = verses.filter((v) => !searchTerm || v.text.toLowerCase().includes(searchTerm.toLowerCase()))

  const readChapter = () => {
    if (verses.length === 0) { toast('info', 'Carregue um capítulo primeiro.'); return }
    const offsets = verseOffsets(verses.map((v) => ({ verse: v.verse, text: v.text })))
    setReadingVerse(verses[0].verse)
    const text = verses.map((v) => `${v.verse}. ${v.text}`).join(' ')
    tts.speak(text, {
      onBoundary: (ci) => { const v = verseAtOffset(offsets, ci); if (v !== null) setReadingVerse(v) },
      onEnd: () => setReadingVerse(null),
      onError: () => setReadingVerse(null),
    })
  }
  const stopReading = () => { tts.cancel(); setReadingVerse(null) }

  // Search across cached books
  const runSearch = async () => {
    if (!searchQuery.trim()) { setSearchResults([]); return }
    setSearching(true)
    const q = searchQuery.toLowerCase()
    const results: { book: string; chapter: number; verse: number; text: string }[] = []
    const cached = all.filter((b) => isBookCached(b.abbr))
    for (const b of cached) {
      const chapters = await getBookChapters(b.abbr)
      if (!chapters) continue
      chapters.forEach((ch, ci) => {
        ch.forEach((text, vi) => {
          if (String(text).toLowerCase().includes(q)) results.push({ book: b.name, chapter: ci + 1, verse: vi + 1, text: String(text) })
        })
      })
      if (results.length > 200) { /* cap */ }
    }
    setSearchResults(results.slice(0, 200))
    setSearching(false)
  }

  const markPlanDone = (planId: string, idx: number) => {
    const key = `${planId}:${idx}`
    const cur = plans[planId] || []
    const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]
    setPlans({ ...plans, [planId]: next })
  }

  const isDark = theme === 'dark'
  const wrapCls = isDark ? 'bg-bg text-text' : 'bg-white text-zinc-900'

  return (
    <div className={`min-h-screen ${wrapCls}`}>
      {/* Header app-like */}
      <div className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3">
          <button onClick={() => setPickerOpen(true)} className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-bg/60">
            <BookOpen className="h-5 w-5 text-accent" />
            <div className="text-left">
              <p className="text-sm font-bold leading-tight">{selectedBook}</p>
              <p className="text-[10px] text-muted">Cap. {selectedChapter} · toque para trocar</p>
            </div>
          </button>
          <div className="flex items-center gap-1">
            <button onClick={() => setSettingsOpen(!settingsOpen)} className="rounded-lg p-2 hover:bg-bg/60" title="Configurações"><Settings2 size={18} /></button>
            <button onClick={toggleBookmark} className={`rounded-lg p-2 hover:bg-bg/60 ${isBookmarked ? 'text-amber-400' : 'text-muted'}`} title="Marcar capítulo"><Bookmark size={18} fill={isBookmarked ? 'currentColor' : 'none'} /></button>
          </div>
        </div>
        {/* Tabs */}
        <div className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-4 pb-2 scrollbar-hide">
          {[
            { id: 'read', label: 'Ler', icon: BookOpen },
            { id: 'search', label: 'Pesquisar', icon: Search },
            { id: 'favorites', label: 'Favoritos', icon: Star },
            { id: 'notes', label: 'Anotações', icon: NotebookPen },
            { id: 'plans', label: 'Planos', icon: ListChecks },
            { id: 'history', label: 'Histórico', icon: History },
          ].map((t) => {
            const Icon = t.icon
            return <button key={t.id} onClick={() => setTab(t.id as any)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${tab === t.id ? 'bg-accent text-on-accent' : 'bg-bg/60 text-muted hover:text-text'}`}><Icon size={13} /> {t.label}</button>
          })}
        </div>
      </div>

      {/* Settings popover */}
      {settingsOpen && (
        <div className="mx-auto max-w-3xl px-4 py-3">
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2"><span className="text-xs text-muted">Fonte</span><Button size="sm" onClick={() => setFontSize(Math.max(12, fontSize - 2))}>A-</Button><span className="text-xs">{fontSize}px</span><Button size="sm" onClick={() => setFontSize(Math.min(28, fontSize + 2))}>A+</Button></div>
              <div className="flex items-center gap-2"><span className="text-xs text-muted">Espaço</span><Button size="sm" onClick={() => setLineHeight(Math.max(1.3, lineHeight - 0.1))}>-</Button><span className="text-xs">{lineHeight.toFixed(1)}</span><Button size="sm" onClick={() => setLineHeight(Math.min(2.2, lineHeight + 0.1))}>+</Button></div>
              <Button size="sm" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <><Sun size={14} /> Claro</> : <><Moon size={14} /> Escuro</>}</Button>
              {tts.supported && tts.voices.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted">Voz</span>
                  <select className="field h-8 text-xs" value={tts.voice?.voiceURI || ''} onChange={(e) => { const v = tts.voices.find((x) => x.voiceURI === e.target.value); if (v) tts.setVoice(v) }}>
                    {tts.voices.filter((v) => /^pt/i.test(v.lang)).concat(tts.voices.filter((v) => !/^pt/i.test(v.lang))).map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
                  </select>
                </div>
              )}
              {tts.supported && (
                <div className="flex items-center gap-2"><span className="text-xs text-muted">Velocidade</span><input type="range" min={0.5} max={2} step={0.1} value={tts.rate} onChange={(e) => tts.setRate(Number(e.target.value))} className="w-24" /></div>
              )}
              <Button size="sm" variant="ghost" onClick={() => setSettingsOpen(false)}><X size={14} /></Button>
            </div>
          </Card>
        </div>
      )}

      <div className="mx-auto max-w-3xl px-4 py-4">
        {/* READ TAB */}
        {tab === 'read' && (
          <div className="space-y-4">
            {verseOfDay && (
              <Card className="border-accent/30 bg-accent/5 p-4">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-accent">Versículo do dia</p>
                <p className="text-sm italic">"{verseOfDay.text}"</p>
                <p className="mt-1 text-xs text-muted">{verseOfDay.book} {verseOfDay.chapter}:{verseOfDay.verse}</p>
              </Card>
            )}
            <div className="flex items-center justify-between gap-2">
              <Button size="sm" onClick={() => { if (selectedChapter > 1) setSelectedChapter(selectedChapter - 1) }} disabled={selectedChapter === 1}><ChevronLeft size={14} /> Anterior</Button>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">{selectedBook} {selectedChapter}</h2>
                {tts.supported && (
                  <Button size="sm" variant={tts.speaking ? 'primary' : 'ghost'} onClick={() => tts.speaking ? (tts.paused ? tts.resume() : tts.pause()) : readChapter()} title="Ler capítulo em voz alta">
                    {tts.speaking ? (tts.paused ? <><Play size={14} /> Continuar</> : <><Pause size={14} /> Pausar</>) : <><Volume2 size={14} /> Ler</>}
                  </Button>
                )}
                {tts.speaking && <Button size="sm" variant="ghost" onClick={stopReading} title="Parar leitura"><VolumeX size={14} /></Button>}
              </div>
              <Button size="sm" onClick={() => { if (currentBook && selectedChapter < currentBook.chapters) setSelectedChapter(selectedChapter + 1) }} disabled={!currentBook || selectedChapter >= (currentBook?.chapters || 1)}>Próximo <ChevronRight size={14} /></Button>
            </div>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Buscar no capítulo..." className="field w-full pl-9" />
            </div>
            {loading && <div className="py-12 text-center text-muted"><Loader2 className="mx-auto mb-2 h-8 w-8 animate-spin text-accent" />Carregando...</div>}
            {!loading && verses.length > 0 && (
              <Card className="p-4">
                <div className="space-y-2" style={{ fontSize, lineHeight }}>
                  {filteredVerses.map((v) => {
                    const k = `${selectedBook} ${selectedChapter}:${v.verse}`
                    const hl = highlights[k]
                    const colorCls = HIGHLIGHT_COLORS.find((c) => c.id === hl)?.cls || ''
                    return <div key={v.verse} onClick={() => setVerseAction(v)} className={`flex gap-3 rounded-lg p-2 transition-colors ${colorCls} hover:bg-bg/40 active:bg-bg/60 ${readingVerse === v.verse ? 'ring-2 ring-accent/60 bg-accent/5' : ''}`}>
                      <span className="w-8 shrink-0 text-right text-sm font-bold text-accent">{v.verse}</span>
                      <p className="flex-1">{v.text}</p>
                      {isFav(v.verse) && <Star size={14} className="shrink-0 text-amber-400" fill="currentColor" />}
                      {notes[k] && <NotebookPen size={14} className="shrink-0 text-blue-400" />}
                    </div>
                  })}
                </div>
                {filteredVerses.length === 0 && searchTerm && <p className="py-6 text-center text-muted">Nenhum versículo encontrado.</p>}
              </Card>
            )}
            {!loading && verses.length === 0 && selectedBook && (
              <Card className="p-6 text-center text-muted">
                <p>Capítulo não disponível offline. Conecte-se à internet uma vez para carregar este livro.</p>
              </Card>
            )}
          </div>
        )}

        {/* SEARCH TAB */}
        {tab === 'search' && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && runSearch()} placeholder="Pesquisar palavra ou frase na Bíblia..." className="field w-full pl-9" />
                </div>
                <Button variant="primary" onClick={runSearch} disabled={searching}>{searching ? '...' : 'Buscar'}</Button>
              </div>
              <p className="mt-2 text-[10px] text-muted">Pesquisa nos livros já carregados (offline). Carregue mais livros para ampliar a busca.</p>
            </Card>
            {searchResults.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-muted">{searchResults.length} resultado{searchResults.length !== 1 ? 's' : ''}</p>
                {searchResults.map((r, i) => (
                  <Card key={i} className="p-3">
                    <button onClick={() => { setSelectedBook(r.book); setSelectedChapter(r.chapter); setTab('read') }} className="w-full text-left">
                      <p className="text-xs font-semibold text-accent">{r.book} {r.chapter}:{r.verse}</p>
                      <p className="mt-1 text-sm">{highlightText(r.text, searchQuery)}</p>
                    </button>
                  </Card>
                ))}
              </div>
            )}
            {searchQuery && !searching && searchResults.length === 0 && <Card className="p-6 text-center text-muted">Nenhum resultado. Tente carregar mais livros (abra-os na aba Ler).</Card>}
          </div>
        )}

        {/* FAVORITES TAB */}
        {tab === 'favorites' && (
          <div className="space-y-3">
            {favorites.length === 0 && <Card className="p-6 text-center text-muted">Nenhum favorito ainda. Toque na estrela ⭐ ao lado de um versículo.</Card>}
            {favorites.map((fav: any) => (
              <Card key={fav.id} className="p-3">
                <div className="flex gap-3">
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-accent">{fav.book} {fav.chapter}:{fav.verse}</p>
                    <p className="mt-1 text-sm">{fav.text}</p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button onClick={() => openFav(fav)} className="rounded p-1 text-muted hover:text-accent"><BookOpen size={14} /></button>
                    <button onClick={() => removeFav(fav.id)} className="rounded p-1 text-muted hover:text-red-400"><Trash2 size={14} /></button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* NOTES TAB */}
        {tab === 'notes' && (
          <div className="space-y-3">
            {Object.keys(notes).length === 0 && <Card className="p-6 text-center text-muted">Nenhuma anotação ainda. Use o ícone 📝 ao tocar num versículo.</Card>}
            {Object.entries(notes).filter(([, v]) => (v as string).trim()).map(([ref, text]) => (
              <Card key={ref} className="p-3">
                <p className="text-xs font-semibold text-accent">{ref}</p>
                <p className="mt-1 text-sm">{text as string}</p>
                <button onClick={() => { const { [ref]: _, ...rest } = notes; setNotes(rest) }} className="mt-2 text-xs text-muted hover:text-red-400">Remover</button>
              </Card>
            ))}
            <Card className="p-4">
              <h3 className="mb-2 text-sm font-semibold">Marcadores de capítulo ({bookmarks.length})</h3>
              {bookmarks.length === 0 && <p className="text-xs text-muted">Nenhum marcador. Toque no ícone 🔖 no topo para marcar um capítulo.</p>}
              <div className="flex flex-wrap gap-2">
                {bookmarks.map((b) => {
                  const [book, ch] = b.split('|')
                  return <button key={b} onClick={() => { setSelectedBook(book); setSelectedChapter(Number(ch)); setTab('read') }} className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">{book} {ch}</button>
                })}
              </div>
            </Card>
          </div>
        )}

        {/* PLANS TAB */}
        {tab === 'plans' && (
          <div className="space-y-4">
            {READING_PLANS.map((plan) => {
              const done = plans[plan.id] || []
              const pct = Math.round((done.length / plan.chapters.length) * 100)
              return <Card key={plan.id} className="p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div><h3 className="text-sm font-bold">{plan.name}</h3><p className="text-xs text-muted">{plan.desc}</p></div>
                  <span className="text-sm font-bold text-accent">{pct}%</span>
                </div>
                <div className="mb-3 h-2 overflow-hidden rounded-full bg-bg/60"><div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} /></div>
                <div className="grid grid-cols-6 gap-1 sm:grid-cols-10">
                  {plan.chapters.slice(0, 60).map((ch, idx) => {
                    const key = `${plan.id}:${idx}`
                    const isDone = done.includes(key)
                    return <button key={idx} onClick={() => markPlanDone(plan.id, idx)} title={`${ch.book} ${ch.chapter}`} className={`flex h-8 items-center justify-center rounded text-[10px] font-bold ${isDone ? 'bg-emerald-500 text-white' : 'bg-bg/60 text-muted hover:bg-bg/80'}`}>{idx + 1}</button>
                  })}
                </div>
                {plan.chapters.length > 60 && <p className="mt-2 text-[10px] text-muted">Mostrando 60 de {plan.chapters.length} capítulos.</p>}
              </Card>
            })}
          </div>
        )}

        {/* HISTORY TAB */}
        {tab === 'history' && (
          <div className="space-y-2">
            {history.length === 0 && <Card className="p-6 text-center text-muted">Nenhum histórico ainda.</Card>}
            {history.map((h, i) => (
              <Card key={i} className="p-3">
                <button onClick={() => { setSelectedBook(h.book); setSelectedChapter(h.chapter); setTab('read') }} className="flex w-full items-center justify-between text-left">
                  <div><p className="text-sm font-semibold">{h.book} {h.chapter}</p><p className="text-[10px] text-muted">{new Date(h.at).toLocaleString('pt-BR')}</p></div>
                  <ChevronRight size={14} className="text-muted" />
                </button>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Book/chapter picker modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center">
          <div className="w-full max-w-2xl rounded-2xl border border-border bg-bg p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-bold">Escolher livro e capítulo</h3>
              <button onClick={() => setPickerOpen(false)} className="rounded p-1 hover:bg-bg/60"><X size={18} /></button>
            </div>
            <div className="mb-3 flex gap-2">
              <button onClick={() => setPickerTestament('at')} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${pickerTestament === 'at' ? 'bg-accent text-on-accent' : 'bg-bg/60 text-muted'}`}>Antigo Testamento</button>
              <button onClick={() => setPickerTestament('nt')} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${pickerTestament === 'nt' ? 'bg-accent text-on-accent' : 'bg-bg/60 text-muted'}`}>Novo Testamento</button>
            </div>
            <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {(pickerTestament === 'at' ? BIBLE_BOOKS['Antigo Testamento'] : BIBLE_BOOKS['Novo Testamento']).map((b) => (
                <button key={b.abbr} onClick={() => { setSelectedBook(b.name); setSelectedChapter(1); setPickerOpen(false) }} className={`rounded-lg px-3 py-2 text-left text-sm ${selectedBook === b.name ? 'bg-accent text-on-accent' : 'bg-bg/60 hover:bg-bg/80'}`}>
                  <div className="font-semibold">{b.name}</div>
                  <div className="text-[10px] opacity-80">{b.chapters} cap.</div>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <label className="text-xs text-muted">Capítulo:</label>
              <input type="number" min={1} max={currentBook?.chapters || 1} value={selectedChapter} onChange={(e) => setSelectedChapter(Math.max(1, Math.min(currentBook?.chapters || 1, Number(e.target.value) || 1)))} className="field w-20" />
              <Button size="sm" onClick={() => setPickerOpen(false)}>OK</Button>
            </div>
          </div>
        </div>
      )}

      {/* Verse action sheet */}
      {verseAction && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-bg p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold">{selectedBook} {selectedChapter}:{verseAction.verse}</h3>
              <button onClick={() => setVerseAction(null)} className="rounded p-1 hover:bg-bg/60"><X size={18} /></button>
            </div>
            <p className="mb-4 text-sm italic text-muted">"{verseAction.text}"</p>
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" onClick={() => { toggleFav(verseAction.verse, verseAction.text); setVerseAction(null) }}><Star size={14} /> {isFav(verseAction.verse) ? 'Desfavoritar' : 'Favoritar'}</Button>
              <Button size="sm" onClick={() => { openNote(verseAction.verse); setVerseAction(null) }}><NotebookPen size={14} /> Anotar</Button>
              <Button size="sm" onClick={() => { copyVerse(verseAction.verse, verseAction.text); setVerseAction(null) }}><Copy size={14} /> Copiar</Button>
              <Button size="sm" onClick={() => { shareVerse(verseAction.verse, verseAction.text); setVerseAction(null) }}><Share2 size={14} /> Compartilhar</Button>
            </div>
            <div className="mt-3">
              <p className="mb-1 text-xs text-muted">Destacar:</p>
              <div className="flex gap-2">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button key={c.id} onClick={() => { highlight(verseAction.verse, c.id); setVerseAction(null) }} className={`h-8 w-8 rounded-full border-2 ${c.cls} ${highlights[refKey(verseAction.verse)] === c.id ? 'border-accent' : 'border-transparent'}`} title={c.label} />
                ))}
                <button onClick={() => { const k = refKey(verseAction.verse); const { [k]: _, ...rest } = highlights; setHighlights(rest); setVerseAction(null) }} className="flex h-8 w-8 items-center justify-center rounded-full bg-bg/60 text-xs text-muted" title="Remover destaque"><X size={12} /></button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Note editor modal */}
      {noteRef && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-bg p-4 shadow-2xl">
            <h3 className="mb-2 text-sm font-bold">Anotação — {noteRef}</h3>
            <textarea value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} rows={5} className="field w-full" placeholder="Escreva sua reflexão..." />
            <div className="mt-2 flex gap-2">
              <Button variant="primary" onClick={saveNote}>Salvar</Button>
              <Button onClick={() => setNoteRef(null)}>Fechar</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function highlightText(text: string, q: string): ReactNode {
  if (!q) return text
  const idx = text.toLowerCase().indexOf(q.toLowerCase())
  if (idx === -1) return text
  return <>{text.slice(0, idx)}<mark className="rounded bg-accent/30 px-0.5">{text.slice(idx, idx + q.length)}</mark>{text.slice(idx + q.length)}</>
}
