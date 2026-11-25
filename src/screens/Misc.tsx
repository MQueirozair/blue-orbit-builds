import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, CalendarDays, ChevronDown, ChevronRight, CircleHelp, MessageCircle, Mic2, Music2, Search, Send, Settings, Shuffle, Sparkles, Upload, Users, Vote } from 'lucide-react'
import { useDb, store } from '../lib/store'
import { buildChordCatalog, transposeSheet, KEYS } from '../lib/chords'
import { Button, Card, EmptyState, Field, Modal, PageTitle, Select, Tabs, Textarea, useToast } from '../components/ui'

function Placeholder({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <div><PageTitle title={title} subtitle={description} />
    <Card className="p-6">{children || <p className="text-sm text-muted">Esta área está pronta para receber sua integração. A estrutura e o fluxo já seguem o padrão do restante do app.</p>}</Card>
  </div>
}

const CONTENT_FILES = import.meta.glob('../../data/content/*.{json,md,txt}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

function userContent(pattern: RegExp): unknown | null {
  const entry = Object.entries(CONTENT_FILES).find(([path]) => pattern.test(path))
  if (!entry) return null
  try { return JSON.parse(entry[1]) as unknown } catch { return entry[1] }
}

function CredentialNotice() {
  return <p className="rounded-sm border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
    Credencial do serviço não configurada neste host. Nenhuma chamada externa é feita sem configuração no ambiente de hospedagem.
  </p>
}

function MissingContent({ file }: { file: string }) {
  return <Card className="p-6"><h2 className="text-lg font-semibold">Conteúdo não fornecido</h2>
    <p className="mt-2 text-sm text-muted">Adicione seus arquivos em <code>data/content/{file}</code> para usar esta área. Nenhum texto de terceiros é incluído no aplicativo.</p>
  </Card>
}

export function Groups() {
  const db = useDb()
  const toast = useToast()
  const [openId, setOpenId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [newMembers, setNewMembers] = useState('1')
  const group = db.groups.find((g) => g.id === openId)
  const shared = group ? db.repertoires.filter((r) => r.groupId === group.id) : []
  const sharedSongs = new Set(shared.flatMap((r) => r.songs.map((s) => s.songId)))

  return <div><PageTitle title="Meus grupos" subtitle="Equipes, coros e comunidades que compartilham cifras." />
    <Card className="mb-3 grid gap-3 p-4 md:grid-cols-3">
      <Field label="Nome do grupo" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nome da equipe" />
      <Field label="Membros" type="number" min={1} value={newMembers} onChange={(e) => setNewMembers(e.target.value)} />
      <Button variant="primary" disabled={!newName.trim()} onClick={() => {
        store.addGroup({ name: newName.trim(), members: Math.max(1, Number(newMembers) || 1), status: 'active', description: 'Grupo criado neste dispositivo.' })
        setNewName(''); setNewMembers('1')
        toast('success', 'Grupo criado neste dispositivo.')
      }}>Novo grupo</Button>
    </Card>
    <div className="grid gap-3 md:grid-cols-2">
      {db.groups.map((g) => <Card key={g.id} className="p-4">
        <div className="flex items-start justify-between"><h2 className="text-lg font-semibold">{g.name}</h2><span className="chip text-success">{g.status === 'active' ? 'Ativo' : g.status}</span></div>
        <p className="mt-1 text-sm text-muted">{g.description}</p>
        <p className="mt-3 text-xs text-muted">{g.members} membros · {db.repertoires.filter((r) => r.groupId === g.id).length} repertório(s) compartilhado(s)</p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="primary" onClick={() => setOpenId(g.id)}>Entrar</Button>
          <Button size="sm" onClick={() => setOpenId(g.id)}>Stats</Button>
          <Button size="sm" onClick={() => toast('info', 'A agenda do grupo entra quando o backend for conectado. Veja os repertórios compartilhados em Stats.')}>Agenda</Button>
        </div>
      </Card>)}
    </div>
    <Modal open={!!group} onClose={() => setOpenId(null)} title={group?.name || 'Grupo'}>
      {group && <div className="space-y-3 text-sm">
        <p className="text-muted">{group.description}</p>
        <dl className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-sm bg-surface-2 p-3"><dt className="text-xs text-muted">Membros</dt><dd className="text-lg font-semibold">{group.members}</dd></div>
          <div className="rounded-sm bg-surface-2 p-3"><dt className="text-xs text-muted">Repertórios compartilhados</dt><dd className="text-lg font-semibold">{shared.length}</dd></div>
          <div className="rounded-sm bg-surface-2 p-3"><dt className="text-xs text-muted">Músicas nesses repertórios</dt><dd className="text-lg font-semibold">{sharedSongs.size}</dd></div>
          <div className="rounded-sm bg-surface-2 p-3"><dt className="text-xs text-muted">Cifras no acervo local</dt><dd className="text-lg font-semibold">{db.songs.length}</dd></div>
        </dl>
        {shared.length > 0 && <div>
          <p className="mb-1 font-medium">Repertórios</p>
          <ul className="space-y-1">{shared.map((r) => <li key={r.id}><Link className="link" to={`/repertoire?id=${r.id}`} onClick={() => setOpenId(null)}>{r.name} · {r.songs.length} música(s)</Link></li>)}</ul>
        </div>}
        <p className="text-xs text-muted">Números calculados dos dados deste dispositivo. A lista nominal de membros e a agenda dependem do backend.</p>
      </div>}
    </Modal>
  </div>
}

function LocalRows({ rows, render }: { rows: Record<string, unknown>[]; render: (row: Record<string, unknown>) => ReactNode }) {
  if (!rows.length) return <EmptyState title="Nada cadastrado" body="Use o formulário acima para adicionar o primeiro item." />
  return <ul className="divide-y divide-border">{rows.map((row, i) => (
    <li key={String(row.id ?? i)} className="py-2 text-sm">{render(row)}</li>
  ))}</ul>
}

export function GroupScale() {
  const db = useDb()
  const toast = useToast()
  const [volunteer, setVolunteer] = useState('')
  const [role, setRole] = useState('')
  const [date, setDate] = useState('')
  const rows = (db.sync.extraTables?.scale ?? []) as Record<string, unknown>[]
  return <div><PageTitle title="Escala de voluntários" subtitle="Escala local de músicos e vocalistas por data." />
    <Card className="mb-3 grid gap-3 p-4 md:grid-cols-4">
      <Field label="Voluntário" value={volunteer} onChange={(e) => setVolunteer(e.target.value)} placeholder="Nome do voluntário" />
      <Field label="Função" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Vocal, violão, teclado..." />
      <Field label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <Button variant="primary" disabled={!volunteer.trim()} onClick={() => {
        store.addExtraRow('scale', { volunteer: volunteer.trim(), role: role.trim() || 'Músico', date })
        setVolunteer(''); setRole(''); setDate('')
        toast('success', 'Voluntário adicionado à escala.')
      }}>Adicionar à escala</Button>
    </Card>
    <Card className="p-4"><h2 className="mb-2 text-lg font-semibold">Escala ({rows.length})</h2>
      <LocalRows rows={rows} render={(row) => <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{String(row.volunteer ?? '')}</span>
        <span className="text-xs text-muted">{String(row.role ?? '')}{row.date ? ` · ${String(row.date)}` : ''}</span>
      </div>} />
    </Card>
  </div>
}

export function GroupAgenda() {
  const db = useDb()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [place, setPlace] = useState('')
  const rows = (db.sync.extraTables?.agenda ?? []) as Record<string, unknown>[]
  return <div><PageTitle title="Agenda do grupo" subtitle="Compromissos e eventos salvos neste dispositivo." />
    <Card className="mb-3 grid gap-3 p-4 md:grid-cols-4">
      <Field label="Compromisso" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Culto de domingo" />
      <Field label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <Field label="Local" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Onde acontece" />
      <Button variant="primary" disabled={!title.trim()} onClick={() => {
        store.addExtraRow('agenda', { title: title.trim(), date, place: place.trim() })
        setTitle(''); setDate(''); setPlace('')
        toast('success', 'Compromisso adicionado à agenda.')
      }}>Novo compromisso</Button>
    </Card>
    <Card className="p-4"><h2 className="mb-2 text-lg font-semibold">Compromissos ({rows.length})</h2>
      <LocalRows rows={rows} render={(row) => <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{String(row.title ?? '')}</span>
        <span className="text-xs text-muted">{[row.date, row.place].filter(Boolean).map(String).join(' · ')}</span>
      </div>} />
    </Card>
  </div>
}

export function VirtualRehearsal() {
  const db = useDb()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [link, setLink] = useState('')
  const rows = (db.sync.extraTables?.rehearsals ?? []) as Record<string, unknown>[]
  return <div><PageTitle title="Ensaio virtual" subtitle="Encontros remotos com link e data, salvos localmente." />
    <Card className="mb-3 grid gap-3 p-4 md:grid-cols-4">
      <Field label="Título do ensaio" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Ensaio geral" />
      <Field label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <Field label="Link da sala" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
      <Button variant="primary" disabled={!title.trim()} onClick={() => {
        store.addExtraRow('rehearsals', { title: title.trim(), date, link: link.trim() })
        setTitle(''); setDate(''); setLink('')
        toast('success', 'Ensaio virtual criado.')
      }}>Novo ensaio</Button>
    </Card>
    <Card className="p-4"><h2 className="mb-2 text-lg font-semibold">Ensaios ({rows.length})</h2>
      <LocalRows rows={rows} render={(row) => <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{String(row.title ?? '')}</span>
        <span className="text-xs text-muted">{[row.date, row.link].filter(Boolean).map(String).join(' · ')}</span>
      </div>} />
    </Card>
  </div>
}

export function Account() {
  const db = useDb()
  const toast = useToast()
  const [tab, setTab] = useState('profile')
  const [profile, setProfile] = useState(() => ({
    name: db.user.name, email: db.user.email, phone: db.user.phone || '', city: db.user.city || '',
    church: db.user.church || '', instrument: db.user.instrument || '', occupation: db.user.occupation || '',
    experience: db.user.experience || '', bio: db.user.bio || '',
  }))
  const set = (key: keyof typeof profile, value: string) => setProfile((p) => ({ ...p, [key]: value }))
  return <div><PageTitle title="Minha conta" subtitle="Perfil, assinatura e segurança." />
    <Tabs value={tab} onChange={setTab} tabs={[{ id: 'profile', label: 'Perfil' }, { id: 'plan', label: 'Assinatura' }, { id: 'security', label: 'Segurança' }]} />
    {tab === 'profile' ? <Card className="grid max-w-3xl gap-3 p-5 md:grid-cols-2">
      <Field label="Nome" value={profile.name} onChange={(e) => set('name', e.target.value)} />
      <Field label="E-mail" value={profile.email} disabled hint="O e-mail não pode ser alterado nesta versão." />
      <Field label="Telefone" value={profile.phone} onChange={(e) => set('phone', e.target.value)} placeholder="(00) 00000-0000" />
      <Field label="Cidade" value={profile.city} onChange={(e) => set('city', e.target.value)} placeholder="Sua cidade" />
      <Field label="Igreja" value={profile.church} onChange={(e) => set('church', e.target.value)} placeholder="Nome da igreja" />
      <Field label="Instrumento" value={profile.instrument} onChange={(e) => set('instrument', e.target.value)} placeholder="Ex.: violão, teclado" />
      <Field label="Ocupação" value={profile.occupation} onChange={(e) => set('occupation', e.target.value)} placeholder="Ex.: professor, músico" />
      <Field label="Experiência musical" value={profile.experience} onChange={(e) => set('experience', e.target.value)} placeholder="Ex.: 5 anos" />
      <div className="md:col-span-2"><Textarea label="Biografia" rows={3} value={profile.bio} onChange={(e) => set('bio', e.target.value)} placeholder="Conte um pouco sobre você" /></div>
      <div className="md:col-span-2"><Button variant="primary" onClick={() => { store.updateUser(profile); toast('success', 'Perfil salvo neste dispositivo.') }}>Salvar perfil</Button></div>
    </Card> : tab === 'plan' ? <Card className="max-w-3xl space-y-3 p-5">
      <h2 className="text-lg font-semibold">Plano atual: Local · R$ 0</h2>
      <p className="text-sm text-muted">Grátis para criar, editar, imprimir e tocar. Sem cadastro e sem anúncio.</p>
      <p className="text-sm text-muted">Banda (R$ 14,90/mês) e Estúdio (R$ 39,90/mês) entram quando o backend e o Stripe forem conectados. Não há cobrança ativa nesta versão.</p>
      <Button variant="secondary" disabled>Cancelar assinatura</Button>
      <p className="text-xs text-muted">Quando houver plano pago, o cancelamento fica em um clique aqui, com confirmação por e-mail.</p>
    </Card> : <Card className="max-w-3xl space-y-3 p-5">
      <h2 className="text-lg font-semibold">Segurança</h2>
      <Field label="Senha atual" type="password" /><Field label="Nova senha" type="password" />
      <Button variant="primary" onClick={() => toast('info', 'Troca de senha disponível quando houver provedor de autenticação.')}>Alterar senha</Button>
      <div className="border-t border-border pt-3">
        <h3 className="font-semibold">Apagar dados locais</h3>
        <p className="mt-1 text-sm text-muted">Remove cifras, repertórios e notas deste dispositivo e restaura os exemplos iniciais. Faça um backup antes.</p>
        <Button
          variant="danger"
          className="mt-3"
          onClick={() => {
            if (window.confirm('Apagar todos os dados locais e restaurar os exemplos? Esta ação não pode ser desfeita.')) {
              store.reset()
              toast('success', 'Dados locais apagados.')
            }
          }}
        >
          Apagar dados locais
        </Button>
      </div>
    </Card>}
  </div>
}

export function TransposeTool() {
  const db = useDb()
  const [text, setText] = useState('')
  const [semi, setSemi] = useState(0)
  const [songId, setSongId] = useState('')
  const result = useMemo(() => transposeSheet(text, semi), [text, semi])
  return <div><PageTitle title="Transposição" subtitle="Transponha acordes sem alterar a letra." />
    <Card className="grid gap-4 p-4 lg:grid-cols-2">
      <div className="space-y-3">
        <Select label="Carregar cifra salva" value={songId} onChange={(e) => { setSongId(e.target.value); const s = db.songs.find((x) => x.id === e.target.value); if (s) setText(s.content) }}>
          <option value="">Colar Manualmente</option>{db.songs.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </Select>
        <Textarea label="Cifra" rows={14} value={text} onChange={(e) => setText(e.target.value)} placeholder={'C      G      Am     F\nCole aqui sua cifra'} />
        <div className="flex items-center gap-2"><Button onClick={() => setSemi((n) => n - 1)}>−</Button><span className="w-10 text-center font-mono text-accent">{semi > 0 ? `+${semi}` : semi}</span><Button onClick={() => setSemi((n) => n + 1)}>+</Button></div>
      </div>
      <div><p className="mb-1 text-sm font-medium">Resultado</p><pre className="chord-sheet scrollbar h-full min-h-80 overflow-auto rounded-sm bg-bg p-4">{result || '—'}</pre></div>
    </Card>
    <p className="mt-2 text-xs text-muted">As 36 tons disponíveis também estão no seletor do editor e do visualizador. {KEYS.length} opções.</p>
  </div>
}

export function ChordDictionary() {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('dictionary')
  const catalog = useMemo(() => buildChordCatalog().filter((c) => c.name.toLowerCase().includes(q.toLowerCase())), [q])
  return <div><PageTitle title="Dicionário de acordes" subtitle="Consulte acordes, progressões e teoria musical." actions={<span className="chip !border-accent !text-accent">Premium</span>} />
    <Tabs value={tab} onChange={setTab} tabs={[{ id: 'dictionary', label: 'Dicionário' }, { id: 'circle', label: 'Círculo das quintas' }, { id: 'progressions', label: 'Progressões' }, { id: 'theory', label: 'Teoria' }]} />
    {tab === 'dictionary' ? <><Card className="mb-3 p-3"><Field value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar acorde (ex.: Am7)" aria-label="Buscar acorde" /></Card>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-10">{catalog.map((c) => <button key={c.name} className="card p-3 text-center font-mono text-sm hover:border-accent hover:text-accent" title={`Acorde ${c.name} (${c.quality})`}>{c.name}</button>)}</div>
      <p className="mt-3 text-xs text-muted">{catalog.length} acordes exibidos.</p></>
      : <Card className="p-5"><h2 className="text-lg font-semibold">{tab === 'circle' ? 'Círculo das quintas' : tab === 'progressions' ? 'Progressões comuns' : 'Teoria musical'}</h2>
        <p className="mt-2 text-sm text-muted">{tab === 'circle' ? 'C → G → D → A → E → B → F# → C# → G# → D# → A# → F → C' : tab === 'progressions' ? 'I–V–vi–IV · vi–IV–I–V · I–IV–V–I · ii–V–I' : 'Intervalos, escalas e estruturas de acordes explicados de forma simples.'}</p>
      </Card>}
  </div>
}

export function HarmonyGenerator() {
  const [prompt, setPrompt] = useState('')
  return <Placeholder title="Gerador de Harmonia" description="Sugestões de progressões a partir de uma ideia musical."><div className="space-y-3">
    <CredentialNotice />
    <Textarea label="Descreva o clima da música" rows={5} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ex.: uma balada suave em tom menor, com resolução alegre" />
    <Button variant="primary" disabled><Sparkles size={15} /> Gerar Harmonias</Button>
  </div></Placeholder>
}

export function AISongFinder() {
  const [tab, setTab] = useState('search')
  return <div><PageTitle title="Buscador de Músicas com IA" subtitle="Encontre, melhore e gere cifras." actions={<span className="chip !border-accent !text-accent">PRO</span>} />
    <Tabs value={tab} onChange={setTab} tabs={[{ id: 'search', label: 'Busca Inteligente' }, { id: 'lyrics', label: 'Melhorar Letras' }, { id: 'chords', label: 'Gerar Cifras' }]} />
    <Card className="p-4 space-y-3"><CredentialNotice /><Field placeholder="Digite o que você procura" aria-label="Buscar" /><div><Button variant="primary" disabled>Buscar</Button></div></Card>
  </div>
}

type BibleData = { books?: Record<string, Record<string, Array<{ n: number; text: string }>>> }

export function Bible() {
  const raw = userContent(/bible|biblia/i)
  const data = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as BibleData : null
  const books = Object.keys(data?.books ?? {})
  const [book, setBook] = useState(books[0] ?? '')
  const [chapter, setChapter] = useState('1')
  const [favs, setFavs] = useState<string[]>([])
  if (!data || !books.length) return <div><PageTitle title="Bíblia Sagrada" subtitle="Leitor com versículos favoritos." /><MissingContent file="bible.json" /></div>
  const chapters = Object.keys(data.books?.[book] ?? {})
  const activeChapter = chapters.includes(chapter) ? chapter : chapters[0] ?? '1'
  const verses = data.books?.[book]?.[activeChapter] ?? []
  const key = (n: number) => `${book} ${activeChapter}:${n}`
  return <div><PageTitle title="Bíblia Sagrada" subtitle="Leitor com versículos favoritos." />
    <Card className="mb-3 flex flex-wrap gap-3 p-3">
      <Select aria-label="Livro" value={book} onChange={(e) => { setBook(e.target.value); setChapter('1') }}>{books.map((b) => <option key={b}>{b}</option>)}</Select>
      <Select aria-label="Capítulo" value={activeChapter} onChange={(e) => setChapter(e.target.value)}>{chapters.map((c) => <option key={c}>{c}</option>)}</Select>
      <span className="self-center text-xs text-muted">Conteúdo fornecido pelo usuário em data/content/.</span>
    </Card>
    <div className="grid gap-4 lg:grid-cols-3"><Card className="space-y-3 p-5 lg:col-span-2">
      <h2 className="text-lg font-semibold">{book} {activeChapter}</h2>
      {verses.map((v) => <div key={v.n} className="flex gap-3 border-b border-border pb-3">
        <button aria-label={`Favoritar versículo ${v.n}`} className="text-warning" onClick={() => setFavs(favs.includes(key(v.n)) ? favs.filter((x) => x !== key(v.n)) : [...favs, key(v.n)])}>{favs.includes(key(v.n)) ? '⭐' : '☆'}</button>
        <p className="text-sm"><span className="mr-1 font-semibold text-accent">{v.n}</span>{v.text}</p>
      </div>)}
    </Card><Card className="p-4"><h2 className="mb-2 text-lg font-semibold">Versículos favoritos</h2>
      {favs.length ? favs.map((f) => <p key={f} className="border-b border-border py-2 text-sm">{f}</p>) : <p className="text-sm text-muted">Selecione a estrela ao lado de um versículo para salvá-lo.</p>}
    </Card></div>
  </div>
}

type DevotionalDay = { title: string; reference?: string; body: string; prayer?: string; question?: string }
type DevotionalData = { days?: DevotionalDay[] }

export function Devotional() {
  const raw = userContent(/devotional|devocional/i)
  const data = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as DevotionalData : null
  const days = data?.days ?? []
  const [index, setIndex] = useState(0)
  if (!days.length) return <div><PageTitle title="Devocional do dia" subtitle="Reflexões fornecidas pelo usuário." /><MissingContent file="devotional.json" /></div>
  const safe = Math.min(index, days.length - 1)
  const day = days[safe]
  return <div><PageTitle title="Devocional do dia" subtitle={`Dia ${safe + 1} de ${days.length}`} actions={<div className="flex gap-2"><Button size="sm" disabled={safe === 0} onClick={() => setIndex(safe - 1)}>Dia Anterior</Button><Button size="sm" disabled={safe === days.length - 1} onClick={() => setIndex(safe + 1)}>Próximo Dia</Button></div>} />
    <Card className="max-w-3xl space-y-3 p-6"><p className="text-xs uppercase tracking-wide text-info">Reflexão {safe + 1}</p>
      <h2 className="text-xl font-bold">{day.title}</h2>{day.reference && <p className="text-sm text-muted">{day.reference}</p>}
      <p className="text-sm">{day.body}</p>
      {day.prayer && <p className="text-sm"><strong>Oração:</strong> {day.prayer}</p>}
      {day.question && <p className="text-sm"><strong>Para pensar:</strong> {day.question}</p>}
    </Card>
  </div>
}

export function Polls() {
  const db = useDb()
  const toast = useToast()
  const votes = store.extraRows('pollVotes')
  const mine = votes.find((v) => v.user === db.user.email)
  const voted = typeof mine?.optionIndex === 'number' ? mine.optionIndex as number : null
  const options = ['Sexta, 19h', 'Sábado, 15h', 'Domingo, 8h']
  return <div><PageTitle title="Enquetes" subtitle="Participe das decisões da comunidade." />
    <Card className="max-w-2xl p-5"><h2 className="text-lg font-semibold">Qual horário funciona melhor para o ensaio?</h2>
      {options.map((opt, i) => {
        const count = votes.filter((v) => v.optionIndex === i).length
        const pct = votes.length ? Math.round((count / votes.length) * 100) : 0
        return <button key={opt} disabled={voted !== null} onClick={() => {
          store.addExtraRow('pollVotes', { pollId: 'ensaio-horario', optionIndex: i, user: db.user.email })
          toast('success', 'Voto registrado neste dispositivo.')
        }} className={`mb-2 flex w-full items-center justify-between rounded-sm border px-3 py-2 text-left text-sm ${voted === i ? 'border-accent text-accent' : 'border-border hover:border-border-input'}`}>
          {opt}<span>{voted !== null ? `${pct}%` : <Vote size={14} />}</span>
        </button>
      })}
      {voted === null && <p className="mt-2 text-xs text-muted">Um voto por conta neste dispositivo.</p>}
    </Card>
  </div>
}

export function Chat() {
  const db = useDb()
  const [text, setText] = useState('')
  const messages = store.extraRows('chatMessages').map((r) => ({ from: String(r.from ?? ''), body: String(r.body ?? '') }))
  return <div><PageTitle title="Chat" subtitle="Conversas com sua equipe, salvas neste dispositivo." />
    <Card className="flex h-[520px] max-w-3xl flex-col">
      <div className="scrollbar flex-1 space-y-2 overflow-y-auto p-4">
        {messages.map((m, i) => <div key={i} className="rounded-md bg-surface-2 p-2 text-sm"><strong className="text-accent">{m.from}:</strong> {m.body}</div>)}
        {!messages.length && <p className="text-sm text-muted">Nenhuma mensagem ainda.</p>}
      </div>
      <form className="flex gap-2 border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { store.addExtraRow('chatMessages', { from: db.user.name, body: text.trim() }); setText('') } }}>
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Escreva uma mensagem" aria-label="Mensagem" />
        <Button variant="primary" type="submit"><Send size={15} /> Enviar</Button>
      </form>
    </Card>
  </div>
}

export function Admin() {
  const db = useDb()
  const [tab, setTab] = useState('users')
  return <div><PageTitle title="Administração" subtitle="Usuários, estatísticas e sistema." />
    <Tabs value={tab} onChange={setTab} tabs={[{ id: 'users', label: 'Gerenciar Usuários' }, { id: 'stats', label: 'Estatísticas' }, { id: 'db', label: 'Banco de Dados' }, { id: 'system', label: 'Sistema' }]} />
    <div className="mb-3 grid gap-3 sm:grid-cols-3">
      <Card className="p-4"><p className="text-2xl font-bold">{db.songs.length}</p><p className="text-xs text-muted">Músicas</p></Card>
      <Card className="p-4"><p className="text-2xl font-bold">{db.repertoires.length}</p><p className="text-xs text-muted">Repertórios</p></Card>
      <Card className="p-4"><p className="text-2xl font-bold">{db.groups.length}</p><p className="text-xs text-muted">Grupos</p></Card>
    </div>
    {tab === 'users' ? <Card className="p-4"><Field placeholder="Buscar usuário" aria-label="Buscar usuário" />
      <div className="mt-3 rounded-sm border border-border p-3 text-sm"><strong>{db.user.name}</strong> <span className="text-muted">· {db.user.email} · {db.user.role}</span></div>
      <div className="mt-3 flex gap-2"><Button variant="primary">Cadastrar Usuário</Button><Button>Convidar</Button></div>
    </Card> : <Card className="p-5"><p className="text-sm text-muted">Painel {tab} pronto para integração com o provedor de dados.</p></Card>}
  </div>
}

export function Help() {
  const faqs = [
    ['Como adiciono uma música?', 'Abra “Nova música”, informe título e tom, cole a cifra com os acordes acima da letra e salve.'],
    ['Como crio um repertório?', 'Em “Novo repertório”, preencha os dados da apresentação e adicione as músicas do acervo.'],
    ['Como transponho uma cifra?', 'No visualizador, use o seletor de tom ou os botões + e −. A letra permanece intacta.'],
    ['Como compartilho?', 'Abra o repertório e use “Compartilhar” para copiar o link; ative o compartilhamento público no formulário.'],
    ['Funciona sem internet?', 'Sim. Os dados ficam no dispositivo; use “Repertório Offline” para exportar e restaurar backup.'],
  ]
  const [open, setOpen] = useState<number | null>(0)
  const [q, setQ] = useState('')
  return <div><PageTitle title="Ajuda" subtitle="Perguntas frequentes e primeiros passos." />
    <Card className="mb-3 p-3"><Field value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca rápida" aria-label="Busca rápida" /></Card>
    <Card className="divide-y divide-border">
      {faqs.filter(([a, b]) => `${a} ${b}`.toLowerCase().includes(q.toLowerCase())).map(([a, b], i) => <div key={a}>
        <button className="flex w-full items-center justify-between p-4 text-left font-medium" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{a}{open === i ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</button>
        {open === i && <p className="px-4 pb-4 text-sm text-muted">{b}</p>}
      </div>)}
    </Card>
  </div>
}

export function Importer() { return <Placeholder title="Busca de cifras na web" description="Importe cifras de fontes públicas com alinhamento de acordes e letra.">
  <div className="space-y-3"><CredentialNotice /><Field placeholder="Artista e música" aria-label="Artista e música" /><div><Button variant="primary" disabled><Search size={15} /> Buscar</Button></div></div>
</Placeholder> }

export function Transcriber() { return <div><PageTitle title="Transcritor Musical" subtitle="Transcreva áudio para cifras." actions={<span className="chip !border-accent !text-accent">PRO</span>} />
  <div className="mb-4"><CredentialNotice /></div>
  <div className="grid gap-4 md:grid-cols-2">
    <Card className="flex min-h-60 flex-col items-center justify-center gap-2 border-2 border-dashed border-border-input p-6 text-center">
      <Upload size={32} className="text-muted" /><p className="font-medium">Arraste um arquivo MP3, WAV ou OGG</p><p className="text-xs text-muted">Até 100 MB</p>
      <label className="btn-secondary mt-2 cursor-not-allowed opacity-60">Escolher arquivo<input type="file" accept="audio/*" className="hidden" disabled /></label>
    </Card>
    <Card className="p-5"><h2 className="text-lg font-semibold">Controles</h2><p className="mt-2 text-sm text-muted">Velocidade 0,25× a 2× · marcadores (M) · loops A–B · atalhos de teclado.</p>
      <div className="mt-3 flex flex-wrap gap-2">{['0.25×', '0.5×', '1×', '1.5×', '2×'].map((s) => <button key={s} className="chip" disabled>{s}</button>)}</div>
    </Card>
  </div>
</div> }

export function Gallery() {
  const db = useDb()
  return <div><PageTitle title="Galeria de repertório" subtitle="Todos os seus repertórios em um painel visual." />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{db.repertoires.map((r) => <Link key={r.id} to={`/repertoire?id=${r.id}`} className="card flex items-center gap-3 p-4 hover:border-accent">
      <CalendarDays className="text-accent" size={20} /><div><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.songs.length} música(s)</p></div>
    </Link>)}</div>
  </div>
}

export function GenericScreen({ title, icon: Icon = Music2 }: { title: string; icon?: typeof Music2 }) {
  return <div><PageTitle title={title} />
    <EmptyState icon={<Icon size={32} />} title={title} body="Esta tela segue o mesmo padrão de navegação e estados do restante do aplicativo." />
  </div>
}
