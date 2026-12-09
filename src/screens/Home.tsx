import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Heart, ListMusic, Music2, Users, Clock, MessageSquare, ArrowRight, ArrowUpRight,
  Scale, Calendar, List, BookOpen, Wifi, Search, Brain, FileText, Mic, Camera,
  Video, Radio, BarChart3, Globe, Volume2, Headphones, Zap, Scissors, ChevronLeft,
  ChevronRight, TriangleAlert, CalendarCheck, Download,
} from 'lucide-react'
import { useDb, fmtDate } from '../lib/store'
import { useSettings } from '../lib/settings'
import { useAuth } from '../lib/auth'
import { canceledGroupEvents, confirmedGroupEvents } from '../lib/groupAccess'
import { useHorizontalWheel } from '../lib/useHorizontalWheel'
import ProfileGate from '../components/ProfileGate'
import BirthdayHighlight from '../components/BirthdayHighlight'

const topLinks = [
  { label: 'Escala', icon: Scale, color: 'bg-red-500', to: '/scale' },
  { label: 'Ensaio Virtual', icon: Video, color: 'bg-purple-500', to: '/rehearsal' },
  { label: 'Agenda', icon: Calendar, color: 'bg-orange-500', to: '/agenda' },
  { label: 'Setlist ao Vivo', icon: Zap, color: 'bg-green-500', to: '/live' },
  { label: 'Mesa de Retalhos', icon: Scissors, color: 'bg-fuchsia-500', to: '/mashup' },
  { label: 'Músicas', icon: Music2, color: 'bg-blue-500', to: '/mysongs' },
  { label: 'Repertórios', icon: ListMusic, color: 'bg-indigo-500', to: '/repertoires' },
  { label: 'Offline', icon: Wifi, color: 'bg-emerald-500', to: '/offline' },
  { label: 'Ouvir', icon: Headphones, color: 'bg-pink-500', to: '/song' },
]

const shortcuts = [
  { label: 'Buscador de Músicas com IA', icon: Search, color: 'bg-green-600 hover:bg-green-700', to: '/ai-songs' },
  { label: 'Transpositor', icon: Music2, color: 'bg-blue-600 hover:bg-blue-700', to: '/transpose' },
  { label: 'Acordes', icon: Music2, color: 'bg-indigo-600 hover:bg-indigo-700', to: '/chords' },
  { label: 'Harmonia', icon: BarChart3, color: 'bg-purple-600 hover:bg-purple-700', to: '/harmony' },
  { label: 'Importador', icon: FileText, color: 'bg-pink-600 hover:bg-pink-700', to: '/importer' },
  { label: 'Transcritor', icon: Mic, color: 'bg-red-600 hover:bg-red-700', to: '/transcriber' },
  { label: 'Bíblia', icon: BookOpen, color: 'bg-orange-600 hover:bg-orange-700', to: '/bible' },
  { label: 'Devocional', icon: Heart, color: 'bg-rose-600 hover:bg-rose-700', to: '/devotional' },
  { label: 'Enquetes', icon: BarChart3, color: 'bg-yellow-600 hover:bg-yellow-700', to: '/polls' },
  { label: 'Chat', icon: MessageSquare, color: 'bg-teal-600 hover:bg-teal-700', to: '/chat' },
  { label: 'Admin', icon: Globe, color: 'bg-gray-600 hover:bg-gray-700', to: '/admin' },
  { label: 'Ajuda', icon: BookOpen, color: 'bg-cyan-600 hover:bg-cyan-700', to: '/help' },
  { label: 'Galeria', icon: Camera, color: 'bg-lime-600 hover:bg-lime-700', to: '/gallery' },
  { label: 'Escala', icon: Scale, color: 'bg-amber-600 hover:bg-amber-700', to: '/scale' },
  { label: 'Agenda', icon: Calendar, color: 'bg-fuchsia-600 hover:bg-fuchsia-700', to: '/agenda' },
  { label: 'Ensaio', icon: Video, color: 'bg-violet-600 hover:bg-violet-700', to: '/rehearsal' },
  { label: 'Offline', icon: Wifi, color: 'bg-emerald-600 hover:bg-emerald-700', to: '/offline' },
  { label: 'Estatísticas', icon: BarChart3, color: 'bg-slate-600 hover:bg-slate-700', to: '/home' },
]

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

function Stat({ icon: Icon, value, label }: { icon: typeof Music2; value: number; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-bg/60 px-2.5 py-1.5">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent/10 text-accent">
        <Icon size={13} />
      </div>
      <div className="leading-tight">
        <div className="text-base font-bold tabular-nums text-text">{value}</div>
        <div className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</div>
      </div>
    </div>
  )
}

function SectionHeader({ icon: Icon, title, hint, to, cta }: {
  icon: typeof Music2; title: string; hint: string; to?: string; cta?: string
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent">
          <Icon size={14} />
        </div>
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold text-text">{title}</h2>
          <p className="truncate text-[11px] text-muted">{hint}</p>
        </div>
      </div>
      {to && cta && (
        <Link to={to} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-accent transition-colors hover:bg-accent/10">
          {cta} <ArrowRight size={11} />
        </Link>
      )}
    </div>
  )
}

function EmptyState({ icon: Icon, text }: { icon: typeof Music2; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-surface/40 px-3 py-6 text-center">
      <Icon size={18} className="text-muted" />
      <p className="text-xs text-muted">{text}</p>
    </div>
  )
}

export default function Home() {
  const db = useDb()
  const settings = useSettings()
  const { session } = useAuth()

  /** "Ouvir" encontra e abre sozinho a última música usada (ou a mais tocada). */
  const listenTarget = useMemo(() => {
    const recent = db.songs.filter((s) => s.lastUsedAt)
      .sort((a, b) => String(b.lastUsedAt).localeCompare(String(a.lastUsedAt)))[0]
    const favorite = [...db.songs].sort((a, b) => b.playCount - a.playCount)[0]
    const picked = recent || favorite
    return picked ? `/song?id=${picked.id}` : '/mysongs'
  }, [db.songs])
  const cancellations = canceledGroupEvents(db, session?.email)
  const confirmations = confirmedGroupEvents(db, session?.email)
  const quickScrollRef = useHorizontalWheel<HTMLDivElement>()
  const recent = [...db.songs]
    .sort((a, b) => new Date(b.lastUsedAt || b.createdAt).getTime() - new Date(a.lastUsedAt || a.createdAt).getTime())
    .slice(0, settings.recentlyViewedCount)
  const recentIds = new Set(recent.map((song) => song.id))
  const latest = [...db.songs]
    .filter((song) => !recentIds.has(song.id))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4)
  const featured = latest.length ? latest : recent

  function scrollQuick(direction: number) {
    const el = quickScrollRef.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    el.scrollLeft = Math.max(0, Math.min(max, el.scrollLeft + direction * 260))
  }

  return (
    <div className="space-y-3 sm:space-y-5">
      <ProfileGate />
      {cancellations.length > 0 && <div role="alert" aria-label="Aviso de ensaio cancelado"
        className="relative overflow-hidden rounded-xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-rose-500/10 to-transparent p-4 shadow-lg shadow-amber-950/40">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300"><TriangleAlert size={22} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold uppercase tracking-wide text-amber-200">Ensaio cancelado</p>
            <p className="text-sm font-semibold text-text">{cancellations[0].title} · {cancellations[0].groupName}</p>
            <p className="text-xs text-muted">
              {cancellations[0].date ? `${fmtDate(cancellations[0].date)} · ` : ''}
              {cancellations[0].cancellationReason || 'Verifique o grupo para detalhes.'}
              {cancellations.length > 1 ? ` · +${cancellations.length - 1} outro(s)` : ''}
            </p>
          </div>
          <Link to="/groups" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-300">
            Ver no grupo <ArrowRight size={13} />
          </Link>
        </div>
      </div>}
      {confirmations.length > 0 && <div aria-label="Minha presença confirmada"
        className="relative overflow-hidden rounded-xl border border-emerald-400/40 bg-gradient-to-r from-emerald-500/18 via-teal-500/8 to-transparent p-4 shadow-lg shadow-emerald-950/30">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300"><CalendarCheck size={22} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold uppercase tracking-wide text-emerald-200">Presença confirmada</p>
            <p className="text-sm font-semibold text-text">{confirmations[0].title} · {confirmations[0].groupName}</p>
            <p className="text-xs text-muted">
              {fmtDate(confirmations[0].date)}{confirmations[0].time ? ` · ${confirmations[0].time}` : ''}
              {confirmations[0].repertoireName ? ` · ${confirmations[0].repertoireName}` : ''}
              {(() => {
                const roles = confirmations[0].rsvpRoles?.[String(session?.email || '').toLowerCase()] || []
                return roles.length ? ` · ${roles.join(', ')}` : ''
              })()}
              {confirmations.length > 1 ? ` · +${confirmations.length - 1} outro(s)` : ''}
            </p>
          </div>
          <Link to="/groups" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-400 px-3 text-xs font-bold text-emerald-950 transition-colors hover:bg-emerald-300">
            Ver meu ensaio <ArrowRight size={13} />
          </Link>
        </div>
      </div>}
      {/* Hero */}
      <div className="relative overflow-hidden rounded-xl border border-border bg-surface p-4 sm:p-5">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">MRQ Cifras</p>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-text sm:text-xl">Pronto para o próximo ensaio?</h1>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
              Seu acervo no dispositivo: {plural(db.songs.length, 'cifra', 'cifras')}, {plural(db.repertoires.length, 'repertório', 'repertórios')} e {plural(db.groups.length, 'grupo', 'grupos')} prontos para tocar.
            </p>
          </div>
          <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-2">
            <Stat icon={Music2} value={db.songs.length} label="Cifras" />
            <Stat icon={ListMusic} value={db.repertoires.length} label="Repertórios" />
            <Stat icon={Users} value={db.groups.length} label="Grupos" />
          </div>
        </div>
        <BirthdayHighlight />
      </div>

      {/* Acesso rápido */}
      <section>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Acesso rápido</h2>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Rolar atalhos para a esquerda" title="Rolar para a esquerda" onClick={() => scrollQuick(-1)}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:border-accent/40 hover:text-text">
              <ChevronLeft size={13} />
            </button>
            <button type="button" aria-label="Rolar atalhos para a direita" title="Rolar para a direita" onClick={() => scrollQuick(1)}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:border-accent/40 hover:text-text">
              <ChevronRight size={13} />
            </button>
            <span className="ml-1 hidden text-[10px] text-muted sm:inline">Deslize para ver mais</span>
          </div>
        </div>
        <div ref={quickScrollRef} data-quick-access className="scrollbar-hide flex items-center gap-1.5 overflow-x-auto pb-1">
          {topLinks.map(({ label, icon: Icon, color, to }) => (
            <Link key={label} to={label === 'Ouvir' ? listenTarget : to}
              title={label === 'Ouvir' ? 'Abrir a última música tocada' : undefined}
              className={`group flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${color}`}>
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white/15">
                <Icon size={12} />
              </span>
              {label}
            </Link>
          ))}
        </div>
      </section>

      {/* Banner offline */}
      <Link to="/offline" className="group flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/12 via-emerald-500/4 to-transparent p-3 transition-colors hover:border-emerald-500/35">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
          <Wifi size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-text">📲 Salvar cifras no dispositivo</p>
          <p className="text-xs text-muted">Modo local ativo · backup e restauração em um clique.</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 transition-colors group-hover:bg-emerald-500/25">
          Gerenciar <ArrowUpRight size={11} />
        </span>
      </Link>

      {/* Instalar o app — celular/tablet */}
      <Link to="/download" className="group flex items-start gap-3 rounded-xl border border-accent/25 bg-gradient-to-r from-accent/12 via-accent/5 to-transparent p-3 lg:hidden">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
          <Download size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-text">Instalar o MRQ Cifras no aparelho</p>
          <p className="text-xs text-muted">Adicione à tela inicial e use como um app, sem loja.</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-accent/15 px-2 py-1 text-[11px] font-semibold text-accent transition-colors group-hover:bg-accent/25">
          Instalar <ArrowUpRight size={11} />
        </span>
      </Link>

      {/* Grade de atalhos */}
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-9">
        {shortcuts.map(({ label, icon: Icon, color, to }) => (
          <Link key={label} to={to} className={`group relative flex min-h-[76px] flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl p-2 text-center text-white ring-1 ring-white/10 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:ring-white/25 ${color}`}>
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/12 via-transparent to-black/20" />
            <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
              <Icon size={16} />
            </div>
            <span className="relative line-clamp-2 text-[10px] font-semibold leading-tight sm:text-[11px]">{label}</span>
            {label === 'Músicas' && <span className="relative rounded-full bg-white/25 px-1.5 py-0.5 text-[9px] font-bold tabular-nums">{db.songs.length}</span>}
            {label === 'Repertórios' && <span className="relative rounded-full bg-white/25 px-1.5 py-0.5 text-[9px] font-bold tabular-nums">{db.repertoires.length}</span>}
            {label === 'Grupos' && <span className="relative rounded-full bg-white/25 px-1.5 py-0.5 text-[9px] font-bold tabular-nums">{db.groups.length}</span>}
          </Link>
        ))}
      </div>

      {/* Devocional + Recentes */}
      <div className="grid gap-3 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="h-full rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/8 via-surface to-surface p-3.5">
            <div className="mb-2 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                <Heart size={15} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-text">O Amor de Deus</h2>
                <p className="text-[10px] text-muted">Versículo do dia</p>
              </div>
            </div>
            <div className="rounded-lg border border-amber-500/15 bg-black/25 p-3">
              <p className="text-xs leading-relaxed text-zinc-200">
                "Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna."
              </p>
              <p className="mt-1.5 text-[10px] font-semibold text-amber-300">João 3:16</p>
            </div>
            <Link to="/devotional" className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-amber-400">
              Ler Devocional Completo <ArrowRight size={11} />
            </Link>
          </div>
        </div>

        {settings.showRecentlyViewed && <div className="lg:col-span-3">
          <SectionHeader icon={Clock} title="Recentes" hint="Últimas visualizadas" />
          {recent.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {recent.map((song) => (
                <Link key={song.id} to={`/song?id=${song.id}`} className="group flex items-center gap-2.5 rounded-xl border border-border bg-surface p-2.5 transition-all hover:border-accent/40 hover:bg-surface-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                    <Music2 size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-text group-hover:text-accent">{song.title}</p>
                    <p className="truncate text-[11px] text-muted">{song.artist || 'Sem artista'}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-muted ring-1 ring-border">Tom {song.key}</span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={Clock} text="Suas músicas recentes aparecerão aqui." />
          )}
        </div>}
      </div>

      {/* Músicas recentes */}
      <section>
        <SectionHeader icon={Music2} title="Músicas recentes" hint="Últimas cifras do acervo" to="/mysongs" cta="Ver acervo" />
        {featured.length ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((song) => (
              <article key={song.id} className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-surface p-3 transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md">
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 text-accent">
                    <Music2 size={13} />
                  </div>
                  <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-500/20">Tom: {song.key}</span>
                </div>
                <Link to={`/song?id=${song.id}`} className="line-clamp-2 text-xs font-semibold text-text transition-colors group-hover:text-accent">{song.title}</Link>
                <p className="mt-0.5 truncate text-[11px] text-muted">{song.artist || 'Sem artista'}</p>
                <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-[10px] text-muted">
                  <span>Postado por: mrqstudio</span>
                  <span>{fmtDate(song.createdAt)}</span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState icon={Music2} text="Nenhuma cifra cadastrada ainda." />
        )}
      </section>

      {/* Repertórios recentes */}
      <section>
        <SectionHeader icon={ListMusic} title="Repertórios recentes" hint="Seus próximos encontros" to="/repertoires" cta="Ver todos" />
        {db.repertoires.length ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {db.repertoires.slice(0, 6).map((rep) => (
              <Link key={rep.id} to={`/repertoire?id=${rep.id}`} className="group flex flex-col gap-1.5 rounded-xl border border-border bg-surface p-3 transition-all hover:border-accent/40 hover:bg-surface-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-xs font-semibold text-text group-hover:text-accent">{rep.name}</p>
                  <span className="shrink-0 rounded-md bg-accent/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-accent">{rep.category || 'Geral'}</span>
                </div>
                <p className="text-[11px] text-muted">{rep.location || 'Sem local definido'}</p>
                <div className="mt-auto flex items-center justify-between border-t border-border pt-2 text-[10px] text-muted">
                  <span>{rep.eventDate ? `Data: ${rep.eventDate}` : 'Sem data'}</span>
                  <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-semibold ring-1 ring-border">{rep.songs.length} música(s)</span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState icon={ListMusic} text="Crie seu primeiro repertório para começar." />
        )}
      </section>

      {/* Ensaio Virtual */}
      <section>
        <SectionHeader icon={MessageSquare} title="Ensaio Virtual" hint="Observações da equipe" to="/rehearsal" cta="Ver todas" />
        {db.comments.length ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {db.comments.slice(0, 3).map((comment) => (
              <div key={comment.id} className="rounded-xl border border-border bg-surface p-3">
                <div className="mb-1.5 flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-purple-500/15 text-[10px] font-bold text-purple-300">
                    {(comment.author || 'U').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-text">{comment.author}</p>
                    <p className="text-[10px] text-muted">Comentário</p>
                  </div>
                </div>
                <p className="line-clamp-3 text-xs leading-relaxed text-zinc-300">{comment.body}</p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={MessageSquare} text="Nenhuma observação de ensaio ainda." />
        )}
      </section>
    </div>
  )
}
