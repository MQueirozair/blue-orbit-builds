import { useEffect, useState, type ElementType } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { CalendarDays, ChevronDown, Lock, LogOut, Search, Unlock, Menu, X, Music2, ListMusic, Users, Settings, BookOpen, Shuffle, Sparkles, BarChart3, CircleHelp, Download, Mic2, Vote, MessageCircle, Wrench } from 'lucide-react'
import { useDb, store } from '../lib/store'
import { Button, Modal, SearchBox } from './ui'
import CloudBadge from './CloudBadge'
import { isCloudConfigured, signOutCloud } from '../lib/cloud'
import { normalizeRole, roleLabel, useAuth, type AuthSession } from '../lib/auth'
import { isNativeApp } from '../lib/platform'

const tools = [
  { to: '/transpose', label: 'Transpor', icon: Shuffle },
  { to: '/harmony', label: 'Harmonia', icon: Sparkles },
  { to: '/ai-songs', label: 'Buscador IA', icon: Search },
  { to: '/polls', label: 'Enquetes', icon: Vote },
  { to: '/live', label: 'Setlist', icon: Mic2 },
  { to: '/gallery', label: 'Galeria', icon: ListMusic },
  { to: '/transcriber', label: 'Transcricão', icon: Wrench },
  { to: '/help', label: 'Ajuda', icon: CircleHelp },
  { to: '/chords', label: 'Acordes', icon: BookOpen },
  { to: '/importer', label: 'Importar', icon: Search },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/admin', label: 'Admin', icon: BarChart3 },
  { to: '/download', label: 'Baixar', icon: Download },
]

const toolPermission: Record<string, string> = {
  '/transpose': 'tools.transpose', '/harmony': 'tools.harmony', '/ai-songs': 'tools.ai',
  '/polls': 'polls.vote', '/live': 'repertoires.present', '/gallery': 'repertoires.view',
  '/transcriber': 'tools.ai', '/help': 'account.view', '/chords': 'tools.chords',
  '/importer': 'songs.import', '/chat': 'chat.write', '/admin': 'admin.access', '/download': 'account.view',
}

export default function Header() {
  const db = useDb()
  const { session, can, signOut } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [searchOpen, setSearchOpen] = useState(false)
  const [q, setQ] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const results = q.trim() ? db.songs.filter((s) => `${s.title} ${s.artist} ${s.content}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8) : []
  const identity = (session ?? { role: normalizeRole(db.user.role), email: db.user.email }) as AuthSession
  const displayName = session?.name || db.user.name
  const avatarSrc = db.user.photo || session?.picture || ''
  const initials = (displayName || 'M').trim().slice(0, 2).toUpperCase()
  const allowedTools = tools.filter((t) => can(toolPermission[t.to] || 'account.view'))

  // Ao trocar de página o menu móvel e o menu do avatar devem fechar.
  useEffect(() => {
    setMobileOpen(false)
    setMenuOpen(false)
  }, [loc.pathname])

  function quickSignOut() {
    signOut()
    void signOutCloud()
    nav('/login')
  }

  function toggleMobile() {
    setMobileOpen((v) => !v)
    setMenuOpen(false)
  }

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-border bg-bg">
      <div className="mx-auto flex w-full items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link to="/home" className="truncate text-base font-bold text-accent sm:text-xl">MRQ Cifras</Link>
          <button className="btn-ghost !px-2 md:hidden" aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'} aria-expanded={mobileOpen} onClick={toggleMobile}>{mobileOpen ? <X size={18} /> : <Menu size={18} />}</button>
        </div>
        <nav aria-label="Navegação principal" className="flex shrink-0 items-center justify-end gap-1 lg:gap-2">
          <button className="btn-secondary hidden !px-2 !py-1 !text-xs lg:inline-flex" title={db.zoomLocked ? 'Zoom bloqueado (clique para desbloquear)' : 'Zoom desbloqueado (clique para bloquear)'} aria-label="Zoom" aria-pressed={!db.zoomLocked} onClick={() => store.toggleZoom()}>
            {db.zoomLocked ? <Lock size={14} /> : <Unlock size={14} />}
          </button>
          <button className="btn-ghost !px-2 !py-1 !text-sm" aria-label="Buscar" title="Buscar" onClick={() => setSearchOpen(true)}><Search size={15} /></button>
          {isCloudConfigured() && <span className="hidden lg:inline-flex"><CloudBadge iconsOnly /></span>}
          <div className="hidden items-center gap-3 lg:flex lg:gap-6">
            <NavLink to="/mysongs" title="Músicas" aria-label="Músicas" className={({ isActive }) => `flex items-center gap-1 text-sm ${isActive ? 'text-accent' : 'text-text hover:text-accent'}`}><Music2 size={16} /> <span className="text-muted">{db.songs.length}</span></NavLink>
            <NavLink to="/repertoires" title="Repertórios" aria-label="Repertórios" className={({ isActive }) => `flex items-center gap-1 text-sm ${isActive ? 'text-accent' : 'text-text hover:text-accent'}`}><ListMusic size={16} /> <span className="text-muted">{db.repertoires.length}</span></NavLink>
            <NavLink to="/groups" title="Grupos" aria-label="Grupos" className={({ isActive }) => `flex items-center gap-1 text-sm ${isActive ? 'text-accent' : 'text-text hover:text-accent'}`}><Users size={16} /> <span className="text-muted">{db.groups.length}</span></NavLink>
            <NavLink to="/events" title="Eventos" aria-label="Eventos" className={({ isActive }) => `flex items-center gap-1 text-sm ${isActive ? 'text-accent' : 'text-text hover:text-accent'}`}><CalendarDays size={16} /></NavLink>
          </div>
          <div className="relative">
            <button className="btn-ghost !px-2 !py-1 !text-sm" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => { setMenuOpen(!menuOpen); setMobileOpen(false) }}>
              {avatarSrc ? <img src={avatarSrc} alt="Foto de perfil" className="h-6 w-6 rounded-full object-cover" referrerPolicy="no-referrer" /> : <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/15 text-[9px] font-bold text-accent">{initials}</span>}
              <span className="hidden max-w-[130px] truncate lg:inline">{displayName}</span>
              <span className="hidden rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent lg:inline-flex" title="Seu nível de acesso">{roleLabel(identity)}</span>
              <ChevronDown size={14} />
            </button>
            {menuOpen && <div role="menu" className="absolute right-0 top-10 z-50 w-[min(16rem,calc(100vw-1.5rem))] rounded-md border border-border bg-surface/95 p-1 shadow-pop backdrop-blur">
              {can('songs.create') && <MenuLink to="/newsong" icon={Music2} label="Nova música" onGo={() => setMenuOpen(false)} />}
              <MenuLink to="/mysongs" icon={Music2} label="Minhas músicas" onGo={() => setMenuOpen(false)} />
              {can('repertoires.create') && <MenuLink to="/newlist" icon={ListMusic} label="Novo repertório" onGo={() => setMenuOpen(false)} />}
              <MenuLink to="/offline" icon={Download} label="Repertório Offline" onGo={() => setMenuOpen(false)} />
              <MenuLink to="/groups" icon={Users} label="Meus grupos" onGo={() => setMenuOpen(false)} />
              <MenuLink to="/events" icon={CalendarDays} label="Calendário da igreja" onGo={() => setMenuOpen(false)} />
              {can('account.view') && <MenuLink to="/account" icon={Settings} label="Minha conta" onGo={() => setMenuOpen(false)} />}
              {can('settings.edit') && <MenuLink to="/settings" icon={Settings} label="Configurações" onGo={() => setMenuOpen(false)} />}
              <MenuLink to="/bible" icon={BookOpen} label="Bíblia Sagrada" onGo={() => setMenuOpen(false)} />
              {allowedTools.map((t) => <MenuLink key={t.to} to={t.to} icon={t.icon} label={t.label} onGo={() => setMenuOpen(false)} />)}
              <div className="my-1 border-t border-border" />
              {session ? <button role="menuitem" className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-sm hover:bg-surface-2" onClick={() => { quickSignOut(); setMenuOpen(false) }}>
                <Lock size={15} className="text-muted" /> Sair da conta
              </button> : <MenuLink to="/login" icon={Lock} label={isNativeApp() ? 'Entrar' : 'Entrar com Google'} onGo={() => setMenuOpen(false)} />}
            </div>}
          </div>
          {session && <button type="button" aria-label="Sair rapidamente" title="Sair rapidamente"
            className="btn-ghost !px-2 !py-1 !text-xs" onClick={quickSignOut}>
            <LogOut size={14} /> <span className="hidden sm:inline">Sair</span>
          </button>}
        </nav>
      </div>

      {mobileOpen && <div className="border-t border-border bg-surface/95 backdrop-blur md:hidden">
        <div className="max-h-[70vh] overflow-y-auto overscroll-contain px-3 py-3">
          <p className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Ferramentas</p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {allowedTools.map((t) => <Tile key={t.to} to={t.to} icon={t.icon} label={t.label} />)}
            <Tile to="/bible" icon={BookOpen} label="Bíblia" />
            <Tile to="/offline" icon={Download} label="Offline" />
          </div>
          <p className="mt-3 px-1 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Minha conta</p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {can('songs.create') && <Tile to="/newsong" icon={Music2} label="Nova música" />}
            <Tile to="/mysongs" icon={Music2} label="Minhas músicas" />
            {can('repertoires.create') && <Tile to="/newlist" icon={ListMusic} label="Novo repertório" />}
            <Tile to="/groups" icon={Users} label="Meus grupos" />
            <Tile to="/events" icon={CalendarDays} label="Calendário" />
            {can('account.view') && <Tile to="/account" icon={Settings} label="Minha conta" />}
            {can('settings.edit') && <Tile to="/settings" icon={Settings} label="Configurações" />}
            <Tile to="/download" icon={Download} label="Baixar app" />
          </div>
          {isCloudConfigured() && <div className="mt-3 rounded-lg border border-border bg-surface-2/40 px-3 py-2">
            <CloudBadge iconsOnly />
          </div>}
        </div>
      </div>}
    </header>

    <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Buscar no acervo">
      <SearchBox value={q} onChange={setQ} placeholder="Título, artista ou trecho da letra" />
      {!q.trim() && <p className="mt-3 text-xs text-muted">Digite para procurar entre as {db.songs.length} cifras do seu dispositivo.</p>}
      {q.trim() && results.length === 0 && <p className="mt-3 text-xs text-muted">Nada encontrado para “{q}”. Tente outras palavras.</p>}
      <div className="mt-3 space-y-1">
        {results.map((s) => <Link key={s.id} to={`/song?id=${s.id}`} onClick={() => setSearchOpen(false)}
          className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border bg-surface-2/40 px-3 py-2 text-sm transition-colors hover:border-accent/40 hover:text-accent">
          <span className="truncate font-medium">{s.title}</span>
          <span className="shrink-0 text-xs text-muted">{s.artist || 'Sem artista'}</span>
        </Link>)}
      </div>
    </Modal>
    </>
  )
}

function MenuLink({ to, icon: Icon, label, badge, onGo }: { to: string; icon: ElementType; label: string; badge?: string; onGo: () => void }) {
  return <Link role="menuitem" to={to} onClick={onGo} className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm hover:bg-surface-2">
    <Icon size={13} className="text-muted" /><span className="flex-1">{label}</span>
    {badge && <span className="rounded-sm bg-accent/15 px-1 text-[10px] font-bold text-accent">{badge}</span>}
  </Link>
}

function Tile({ to, icon: Icon, label }: { to: string; icon: ElementType; label: string }) {
  return <Link to={to} className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-bg/60 px-2.5 py-2 text-xs font-semibold text-text transition-colors hover:border-accent/40 hover:text-accent">
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent"><Icon size={15} /></span>
    <span className="truncate">{label}</span>
  </Link>
}
