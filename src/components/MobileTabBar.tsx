import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { CalendarDays, CircleHelp, Guitar, Home as HomeIcon, ListMusic, Music2, User, Users, Zap } from 'lucide-react'

type TabDef = {
  to: string
  label: string
  icon: typeof HomeIcon
  /** peso de crescimento: rótulos mais longos (ex.: Repertórios) precisam de mais espaço. */
  grow: string
}

const tabs: TabDef[] = [
  { to: '/home', label: 'Início', icon: HomeIcon, grow: 'grow' },
  { to: '/mysongs', label: 'Músicas', icon: Music2, grow: 'grow-[1.15]' },
  { to: '/repertoires', label: 'Repertórios', icon: ListMusic, grow: 'grow-[1.7]' },
  { to: '/chords', label: 'Acordes', icon: Guitar, grow: 'grow-[1.15]' },
]

const tabsRight: TabDef[] = [
  { to: '/events', label: 'Agenda', icon: CalendarDays, grow: 'grow-[1.05]' },
  { to: '/groups', label: 'Grupos', icon: Users, grow: 'grow-[1.05]' },
  { to: '/help', label: 'Ajuda', icon: CircleHelp, grow: 'grow' },
  { to: '/account', label: 'Conta', icon: User, grow: 'grow' },
]

/**
 * Barra inferior para celular e tablet (até lg). Fica fora do fluxo, com
 * respiro para o notch, e some nas telas imersivas (cifra/apresentação).
 * Os rótulos usam pesos de crescimento para caber sem truncar em 320–430px.
 */
export default function MobileTabBar() {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    let lastY = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (y > lastY + 8 && y > 120) {
        setHidden(true)
      } else if (y < lastY - 8) {
        setHidden(false)
      }
      lastY = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav
      aria-label="Navegação inferior"
      className={`pointer-events-auto fixed inset-x-0 z-40 lg:hidden transition-transform duration-300 ease-out ${hidden ? 'bottom-0 translate-y-full' : 'bottom-0'}`}
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      <div className="pointer-events-auto mx-auto flex w-full max-w-md items-end justify-between gap-0.5 rounded-t-2xl border border-border/80 border-b-0 bg-surface/95 px-1 pb-1.5 pt-1.5 shadow-[0_-4px_24px_rgba(0,0,0,0.35)] backdrop-blur-md">
        {tabs.map((tab) => <Tab key={tab.to} {...tab} />)}

        <NavLink
          to="/live"
          aria-label="Tocar"
          title="Tocar"
          className={({ isActive }) => [
            '-mt-6 flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full border-4 border-bg bg-accent text-on-accent shadow-[0_10px_24px_rgba(0,255,127,0.35)] transition-transform active:scale-95 sm:-mt-7 sm:h-16 sm:w-16',
            isActive ? 'ring-2 ring-accent/70 ring-offset-2 ring-offset-surface' : '',
          ].join(' ')}
        >
          <Zap size={22} strokeWidth={2.4} />
          <span className="text-[9px] font-bold uppercase tracking-wide">Tocar</span>
        </NavLink>

        {tabsRight.map((tab) => <Tab key={tab.to} {...tab} />)}
      </div>
    </nav>
  )
}

function Tab({ to, label, icon: Icon, grow }: TabDef) {
  return (
    <NavLink
      to={to}
      aria-label={label}
      title={label}
      className={({ isActive }) => [
        'flex min-w-0 basis-0 flex-col items-center gap-0.5 rounded-xl px-0.5 py-1 text-[9px] font-semibold leading-none transition-colors',
        grow,
        isActive ? 'text-accent' : 'text-muted hover:text-text',
      ].join(' ')}
    >
      {({ isActive }) => <>
        <span className={[
          'flex h-8 w-8 items-center justify-center rounded-xl transition-colors',
          isActive ? 'bg-accent/15' : 'bg-transparent',
        ].join(' ')}>
          <Icon size={19} strokeWidth={isActive ? 2.4 : 2} />
        </span>
        <span className="w-full truncate text-center">{label}</span>
      </>}
    </NavLink>
  )
}
