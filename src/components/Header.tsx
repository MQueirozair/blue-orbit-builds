import { useState, type ElementType } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { ChevronDown, Lock, Search, Unlock, Menu, X, Music2, ListMusic, Users, Settings, BookOpen, Shuffle, Sparkles, BarChart3, CircleHelp, Download, Mic2, Vote, MessageCircle, Wrench } from 'lucide-react'
import { useDb, store } from '../lib/store'
import { Button, Modal, SearchBox } from './ui'
import SyncBadge from './SyncBadge'

const tools = [
  { to: '/transpose', label: 'Transposição', icon: Shuffle },
  { to: '/harmony', label: 'Gerador de Harmonia', icon: Sparkles },
  { to: '/ai-songs', label: 'Buscador de Músicas com IA', icon: Search, badge: 'PRO' },
  { to: '/polls', label: 'Enquetes', icon: Vote },
  { to: '/live', label: 'Setlist ao Vivo', icon: Mic2 },
  { to: '/gallery', label: 'Galeria de Repertório', icon: ListMusic },
  { to: '/transcriber', label: 'Transcritor Musical', icon: Wrench, badge: 'PRO' },
  { to: '/help', label: 'Ajuda', icon: CircleHelp },
  { to: '/chords', label: 'Dicionário de Acordes', icon: BookOpen, badge: 'Premium' },
  { to: '/importer', label: 'Buscar cifras na web', icon: Search },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/admin', label: 'Administração', icon: BarChart3 },
]

export default function Header() {
  const db = useDb()
  const nav = useNavigate()
  const [searchOpen, setSearchOpen] = useState(false)
  const [q, setQ] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const results = q.trim() ? db.songs.filter((s) => `${s.title} ${s.artist} ${s.content}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8) : []

  return <>
    <header className="sticky top-0 z-40 border-b border-border bg-bg">
      <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex items-center gap-3">
          <Link to="/home" className="text-xl font-bold text-accent">MRQ Cifras</Link>
          <button className="btn-ghost !px-2 md:hidden" aria-label="Abrir menu" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={18} /> : <Menu size={18} />}</button>
        </div>
        <nav aria-label="Navegação principal" className="flex flex-wrap items-center justify-end gap-3 lg:gap-6">
          <button className="btn-secondary !px-2 !py-1 !text-xs" title={db.zoomLocked ? 'Zoom bloqueado (clique para desbloquear)' : 'Zoom desbloqueado (clique para bloquear)'} aria-pressed={!db.zoomLocked} onClick={() => store.toggleZoom()}>
            {db.zoomLocked ? <Lock size={12} /> : <Unlock size={12} />} Zoom {db.zoomLocked ? '🔒' : '🔓'}
          </button>
          <button className="btn-ghost !px-2 !py-1 !text-sm" onClick={() => setSearchOpen(true)}><Search size={15} /> Buscar</button>
          <SyncBadge />
          <NavLink to="/mysongs" className={({ isActive }) => `flex items-center gap-1 text-sm ${isActive ? 'text-accent' : 'text-text hover:text-accent'}`}>Músicas <span className="text-muted">{db.songs.length}</span></NavLink>
          <NavLink to="/repertoires" className={({ isActive }) => `flex items-center gap-1 text-sm ${isActive ? 'text-accent' : 'text-text hover:text-accent'}`}>Repertórios <span className="text-muted">{db.repertoires.length}</span></NavLink>
          <NavLink to="/groups" className={({ isActive }) => `flex items-center gap-1 text-sm ${isActive ? 'text-accent' : 'text-text hover:text-accent'}`}>Grupos <span className="text-muted">{db.groups.length}</span></NavLink>
          <div className="relative">
            <button className="btn-ghost !px-2 !py-1 !text-sm" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen(!menuOpen)}>{db.user.name} <ChevronDown size={14} /></button>
            {menuOpen && <div role="menu" className="absolute right-0 top-10 z-50 w-64 rounded-md border border-border bg-surface p-1 shadow-pop">
              <MenuLink to="/newsong" icon={Music2} label="Nova música" onGo={() => setMenuOpen(false)} />
              <MenuLink to="/mysongs" icon={Music2} label="Minhas músicas" onGo={() => setMenuOpen(false)} />
              <MenuLink to="/newlist" icon={ListMusic} label="Novo repertório" onGo={() => setMenuOpen(false)} />
              <MenuLink to="/offline" icon={Download} label="Repertório Offline" onGo={() => setMenuOpen(false)} />
              <MenuLink to="/groups" icon={Users} label="Meus grupos" onGo={() => setMenuOpen(false)} />
              <MenuLink to="/account" icon={Settings} label="Minha conta" onGo={() => setMenuOpen(false)} />
              <MenuLink to="/bible" icon={BookOpen} label="Bíblia Sagrada" onGo={() => setMenuOpen(false)} />
              <div className="my-1 border-t border-border" />
              {tools.map((t) => <MenuLink key={t.to} to={t.to} icon={t.icon} label={t.label} badge={t.badge} onGo={() => setMenuOpen(false)} />)}
            </div>}
          </div>
        </nav>
      </div>
      {mobileOpen && <nav aria-label="Navegação móvel" className="flex flex-wrap gap-2 border-t border-border px-4 py-2 md:hidden">
        <Button size="sm" onClick={() => { nav('/newsong'); setMobileOpen(false) }}>Nova música</Button>
        <Button size="sm" onClick={() => { nav('/newlist'); setMobileOpen(false) }}>Novo repertório</Button>
        <Button size="sm" onClick={() => { nav('/offline'); setMobileOpen(false) }}>Offline</Button>
      </nav>}
    </header>

    <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Encontrar uma cifra">
      <SearchBox value={q} onChange={setQ} placeholder="Título, artista ou trecho da cifra" />
      <div className="mt-4 space-y-1" role="listbox" aria-label="Resultados">
        {q && !results.length && <p className="py-6 text-center text-sm text-muted">Nenhum resultado para “{q}”.</p>}
        {results.map((s) => <button key={s.id} role="option" aria-selected={false} className="flex w-full items-center justify-between rounded-sm px-3 py-2 text-left hover:bg-surface-2"
          onClick={() => { setSearchOpen(false); setQ(''); nav(`/song?id=${s.id}`) }}>
          <span><span className="block text-sm font-medium">{s.title}</span><span className="block text-xs text-muted">{s.artist || 'Sem artista'} · Tom {s.key}</span></span>
          <span className="text-xs text-muted">Abrir →</span>
        </button>)}
      </div>
    </Modal>
  </>
}

function MenuLink({ to, icon: Icon, label, badge, onGo }: { to: string; icon: ElementType; label: string; badge?: string; onGo: () => void }) {
  return <Link role="menuitem" to={to} onClick={onGo} className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm hover:bg-surface-2">
    <Icon size={15} className="text-muted" /><span className="flex-1">{label}</span>
    {badge && <span className="rounded-sm bg-accent/15 px-1 text-[10px] font-bold text-accent">{badge}</span>}
  </Link>
}
