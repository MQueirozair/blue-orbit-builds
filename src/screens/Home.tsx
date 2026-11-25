import { Link } from 'react-router-dom'
import { BookOpen, Download, ListMusic, Mic2, Music2, Sparkles, Users, Vote, Wrench, MessageCircle, BarChart3, Shuffle, Search, CircleHelp, Images } from 'lucide-react'
import { useDb, fmtDate } from '../lib/store'
import { Button, Card, PageTitle } from '../components/ui'

const shortcuts = [
  { to: '/transpose', label: 'Transposição', icon: Shuffle },
  { to: '/harmony', label: 'Gerador de Harmonia', icon: Sparkles },
  { to: '/ai-songs', label: 'Buscador de Músicas com IA', icon: Search, badge: 'PRO' },
  { to: '/polls', label: 'Enquetes', icon: Vote },
  { to: '/live', label: 'Setlist ao Vivo', icon: Mic2 },
  { to: '/gallery', label: 'Galeria de Repertório', icon: Images },
  { to: '/transcriber', label: 'Transcritor Musical', icon: Wrench, badge: 'PRO' },
  { to: '/help', label: 'Ajuda', icon: CircleHelp },
  { to: '/chords', label: 'Dicionário de Acordes', icon: BookOpen, badge: 'Premium' },
  { to: '/importer', label: 'Buscar cifras na web', icon: Search },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/admin', label: 'Administração', icon: BarChart3 },
]

export default function Home() {
  const db = useDb()
  const recent = [...db.songs].sort((a, b) => (b.lastUsedAt || b.createdAt).localeCompare(a.lastUsedAt || a.createdAt)).slice(0, 5)
  return <div className="space-y-6">
    <PageTitle title="Início" subtitle="Tudo pronto para tocar. Sem anúncio, sem rodeio."
      actions={<><Link to="/newsong" className="btn-primary"><Music2 size={15} /> Nova música</Link><Link to="/newlist" className="btn-secondary"><ListMusic size={15} /> Novo repertório</Link></>} />

    <div className="grid gap-3 sm:grid-cols-3">
      <StatCard label="Músicas" value={db.songs.length} to="/mysongs" icon={Music2} />
      <StatCard label="Repertórios" value={db.repertoires.length} to="/repertoires" icon={ListMusic} />
      <StatCard label="Grupos" value={db.groups.length} to="/groups" icon={Users} />
    </div>

    <Card className="flex flex-wrap items-center gap-4 border-accent/30 bg-gradient-to-r from-accent/10 to-transparent p-4">
      <Download className="text-accent" size={28} />
      <div className="min-w-48 flex-1"><h2 className="font-semibold">Salve cifras no dispositivo</h2><p className="text-sm text-muted">Baixe repertórios e abra suas cifras sem conexão.</p></div>
      <Link to="/offline" className="btn-secondary">Gerenciar <span aria-hidden>→</span></Link>
    </Card>

    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-4">
        <h2 className="mb-3 text-lg font-semibold">Músicas recentes</h2>
        {recent.length ? <ul className="divide-y divide-border">
          {recent.map((s) => <li key={s.id}>
            <Link to={`/song?id=${s.id}`} className="flex items-center justify-between gap-3 py-2 hover:text-accent">
              <span><span className="block text-sm font-medium">{s.title}</span><span className="block text-xs text-muted">{s.artist || 'Sem artista'}</span></span>
              <span className="shrink-0 text-xs text-muted">Tom {s.key}</span>
            </Link>
          </li>)}
        </ul> : <p className="py-6 text-sm text-muted">Ainda não há cifras aqui. Crie a primeira.</p>}
      </Card>
      <Card className="p-4">
        <h2 className="mb-3 text-lg font-semibold">Próximos repertórios</h2>
        {db.repertoires.length ? <ul className="divide-y divide-border">
          {db.repertoires.slice(0, 5).map((r) => <li key={r.id}>
            <Link to={`/repertoire?id=${r.id}`} className="flex items-center justify-between gap-3 py-2 hover:text-accent">
              <span><span className="block text-sm font-medium">{r.name}</span><span className="block text-xs text-muted">{r.location || 'Sem local'} · {r.songs.length} música(s)</span></span>
              <span className="shrink-0 text-xs text-muted">{fmtDate(r.eventDate)}</span>
            </Link>
          </li>)}
        </ul> : <p className="py-6 text-sm text-muted">Nenhum repertório ainda.</p>}
      </Card>
    </div>

    <Card className="flex gap-4 p-5">
      <BookOpen className="shrink-0 text-info" size={28} />
      <div><p className="text-xs font-semibold uppercase tracking-wide text-info">Devocional do dia</p>
        <h2 className="mt-1 text-lg font-semibold">O valor de cada encontro</h2>
        <p className="mt-1 text-sm text-muted">“Toda boa dádiva e todo dom perfeito vêm do alto.” — Tiago 1:17</p>
        <p className="mt-2 text-sm">Um lembrete simples: o cuidado com os outros também é uma forma de louvor.</p>
        <Link to="/devotional" className="link mt-2 inline-block text-sm">Ler devocional completo →</Link>
      </div>
    </Card>

    <div>
      <h2 className="mb-3 text-lg font-semibold">Ferramentas</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {shortcuts.map((s) => <Link key={s.to} to={s.to} className="card flex items-center gap-2 p-3 text-sm transition-colors hover:border-accent hover:text-accent">
          <s.icon size={16} className="shrink-0 text-muted" /><span className="flex-1">{s.label}</span>
          {s.badge && <span className="rounded-sm bg-accent/15 px-1 text-[10px] font-bold text-accent">{s.badge}</span>}
        </Link>)}
      </div>
    </div>
  </div>
}

function StatCard({ label, value, to, icon: Icon }: { label: string; value: number; to: string; icon: typeof Music2 }) {
  return <Link to={to} className="card flex items-center gap-3 p-4 hover:border-accent">
    <Icon className="text-accent" size={22} /><div><div className="text-2xl font-bold">{value}</div><div className="text-xs text-muted">{label}</div></div>
  </Link>
}
