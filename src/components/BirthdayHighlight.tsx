import { useEffect, useState } from 'react'
import { Cake, Sparkles } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { upcomingBirthday } from '../lib/birthday'
import { ageFromBirthDate } from '../lib/age'
import { useDb } from '../lib/store'

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'MR'
}

/** Destaque de aniversário no início — visível para todos os usuários do app. */
export default function BirthdayHighlight() {
  const db = useDb()
  const { session } = useAuth()
  const [imageFailed, setImageFailed] = useState(false)
  const highlight = upcomingBirthday(db.user)

  const photo = db.user.photo || (!db.user.photoRemoved ? session?.picture || '' : '')
  useEffect(() => { setImageFailed(false) }, [photo])

  if (!highlight) return null
  const { name, day, month, daysUntil } = highlight
  const age = ageFromBirthDate(db.user.birthDate ?? '')

  return (
    <section data-birthday aria-label="Aniversariante do mês"
      className="relative mt-4 overflow-hidden rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-500/20 via-pink-500/15 to-fuchsia-500/20 p-3 shadow-lg shadow-amber-950/20">
      <div aria-hidden className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-amber-300/20 blur-2xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-16 left-16 h-28 w-28 rounded-full bg-fuchsia-400/15 blur-2xl" />

      <div className="relative flex items-center gap-3">
        <div className="relative shrink-0">
          <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-amber-300 to-pink-400 text-sm font-black text-amber-950 ring-2 ring-amber-200/70 shadow-lg shadow-amber-950/30">
            {photo && !imageFailed
              ? <img src={photo} alt="Foto do aniversariante" className="h-full w-full object-cover" onError={() => setImageFailed(true)} />
              : <span>{initials(name)}</span>}
          </div>
          <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-[11px] font-black text-amber-950 ring-2 ring-[#121418] shadow-md tabular-nums">
            {day}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">
            <Sparkles size={11} /> Aniversariante do mês
          </div>
          <p className="truncate text-base font-extrabold text-text sm:text-lg">
            Feliz aniversário, {name}! <span aria-hidden>🎉</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {daysUntil === 0 ? 'Hoje é o seu dia!' : `Faltam ${daysUntil} ${daysUntil === 1 ? 'dia' : 'dias'}`}
            {' · '}{day} de {month}
            {age !== null && <> · {age} anos</>}
          </p>
        </div>

        <div aria-hidden className="hidden shrink-0 text-amber-300/70 sm:block">
          <Cake size={30} />
        </div>
      </div>
    </section>
  )
}
