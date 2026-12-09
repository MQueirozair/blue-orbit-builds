import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Ban, CalendarCheck, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, MapPin, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { useDb, store } from '../lib/store'
import { useAuth } from '../lib/auth'
import { norm } from '../lib/groupAccess'
import { churchEventItems, eventsOnDate, monthKey, monthLabel, shiftMonth, type ChurchEventItem } from '../lib/churchEvents'
import type { ChurchEventCategory } from '../lib/types'
import { Button, Card, Modal, PageTitle, Select, Field, Textarea, useToast } from '../components/ui'

type Draft = {
  id?: string
  title: string
  date: string
  startTime: string
  endTime: string
  location: string
  category: ChurchEventCategory
  recurring: 'none' | 'weekly' | 'monthly'
  description: string
}

const CATEGORIES: { id: ChurchEventCategory; label: string; color: string }[] = [
  { id: 'culto', label: 'Culto', color: 'bg-emerald-500/20 text-emerald-300' },
  { id: 'ensaio', label: 'Ensaio', color: 'bg-sky-500/20 text-sky-300' },
  { id: 'estudo', label: 'Estudo bíblico', color: 'bg-violet-500/20 text-violet-300' },
  { id: 'retiro', label: 'Retiro', color: 'bg-amber-500/20 text-amber-300' },
  { id: 'conferencia', label: 'Conferência', color: 'bg-fuchsia-500/20 text-fuchsia-300' },
  { id: 'batismo', label: 'Batismo', color: 'bg-cyan-500/20 text-cyan-300' },
  { id: 'jovens', label: 'Jovens', color: 'bg-pink-500/20 text-pink-300' },
  { id: 'criancas', label: 'Crianças', color: 'bg-orange-500/20 text-orange-300' },
  { id: 'missoes', label: 'Missões', color: 'bg-lime-500/20 text-lime-300' },
  { id: 'outro', label: 'Outro', color: 'bg-zinc-500/20 text-zinc-300' },
]

const labelOf = (category: string) => CATEGORIES.find((c) => c.id === category)?.label || category
const colorOf = (category: string) => CATEGORIES.find((c) => c.id === category)?.color || 'bg-zinc-500/20 text-zinc-300'
const pad = (n: number) => String(n).padStart(2, '0')
const localDateKey = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

function emptyDraft(date: string): Draft {
  return { title: '', date, startTime: '10:00', endTime: '', location: '', category: 'culto', recurring: 'none', description: '' }
}

export default function ChurchEvents({ initialMonth }: { initialMonth?: string }) {
  const db = useDb()
  const { session } = useAuth()
  const toast = useToast()
  const today = localDateKey()
  const [month, setMonth] = useState(initialMonth || today.slice(0, 7))
  const [selectedDate, setSelectedDate] = useState(today)
  const [category, setCategory] = useState('todas')
  const [showCanceled, setShowCanceled] = useState(true)
  const [form, setForm] = useState<Draft | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)

  const allItems = useMemo(() => churchEventItems(db), [db])
  const visible = useMemo(() => allItems.filter((item) =>
    (category === 'todas' || item.category === category) && (showCanceled || !item.canceled)),
  [allItems, category, showCanceled])

  const [year, monthIndex] = month.split('-').map(Number)
  const firstWeekday = new Date(year, monthIndex - 1, 1).getDay()
  const days = Array.from({ length: 42 }, (_, i) => {
    const date = new Date(year, monthIndex - 1, 1 - firstWeekday + i)
    return { key: localDateKey(date), day: date.getDate(), current: date.getMonth() === monthIndex - 1 }
  })
  const dayItems = (key: string) => eventsOnDate(visible, key)
  const selectedItems = dayItems(selectedDate)
  const upcoming = visible.filter((item) => item.date >= today).slice(0, 10)
  const detail = allItems.find((item) => item.id === detailId) || null
  const churchDetail = detail?.source === 'church' ? db.churchEvents.find((e) => e.id === detail.id) : undefined
  const myEmail = session?.email || db.user.email
  const confirmed = churchDetail ? (churchDetail.confirmedEmails ?? []).some((e) => norm(e) === norm(myEmail)) : false

  function save() {
    if (!form) return
    if (!form.title.trim() || !form.date || !form.startTime) {
      toast('warning', 'Preencha título, data e hora do evento.')
      return
    }
    const payload = {
      title: form.title.trim(), date: form.date, startTime: form.startTime,
      endTime: form.endTime || undefined, location: form.location.trim() || 'Local a definir',
      description: form.description.trim(), category: form.category, recurring: form.recurring,
    }
    if (form.id) {
      store.updateChurchEvent(form.id, payload)
      toast('success', 'Evento atualizado.')
    } else {
      store.addChurchEvent({ ...payload, confirmedEmails: [] })
      toast('success', 'Evento adicionado ao calendário.')
    }
    setForm(null)
  }

  function openDetail(item: ChurchEventItem) {
    setSelectedDate(item.date)
    setDetailId(item.id)
  }

  return <div>
    <PageTitle title="Calendário da igreja" subtitle="Todos os eventos, ensaios e reuniões em um só lugar."
      actions={<Button variant="primary" aria-label="Criar evento" onClick={() => setForm(emptyDraft(selectedDate || today))}><Plus size={15} /> Novo evento</Button>} />

    <Card className="mb-3 flex flex-wrap items-center gap-2 p-3">
      <Select aria-label="Filtrar por categoria" value={category} onChange={(e) => setCategory(e.target.value)} className="!w-52">
        <option value="todas">Todas as categorias</option>
        {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </Select>
      <Button size="sm" variant={showCanceled ? 'primary' : 'ghost'} aria-label="Mostrar cancelados" onClick={() => setShowCanceled((v) => !v)}>
        {showCanceled ? 'Cancelados visíveis' : 'Cancelados ocultos'}
      </Button>
      <span className="ml-auto text-xs text-muted">{visible.length} evento(s) no calendário</span>
    </Card>

    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">Calendário de eventos</p>
            <h2 className="text-lg font-semibold capitalize">{monthLabel(year, monthIndex - 1)}</h2>
            <p className="text-xs text-muted">Clique em um dia para ver os eventos.</p>
          </div>
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" aria-label="Mês anterior" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={16} /></Button>
            <Button size="sm" variant="ghost" onClick={() => { setMonth(today.slice(0, 7)); setSelectedDate(today) }}>Hoje</Button>
            <Button size="sm" variant="ghost" aria-label="Próximo mês" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={16} /></Button>
          </div>
        </div>
        <div className="grid grid-cols-7 border-b border-border pb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted">
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1 pt-1">
          {days.map((d) => {
            const items = dayItems(d.key)
            return <button key={d.key} type="button" onClick={() => setSelectedDate(d.key)}
              aria-label={`Dia ${d.day}`}
              className={`min-h-[72px] rounded-md border p-1 text-left text-xs transition-colors sm:min-h-[88px] ${d.current ? 'border-border/60 bg-surface-2/30' : 'border-transparent opacity-40'} ${d.key === selectedDate ? '!border-accent bg-accent/10' : 'hover:border-border'} ${d.key === today ? 'ring-1 ring-accent/40' : ''}`}>
              <span className={`block text-[11px] font-semibold ${d.key === today ? 'text-accent' : 'text-muted'}`}>{d.day}</span>
              <span className="mt-0.5 flex flex-col gap-0.5">
                {items.slice(0, 3).map((item) => <span key={item.id}
                  className={`truncate rounded px-1 py-0.5 text-[10px] font-medium ${colorOf(item.category)} ${item.canceled ? 'line-through opacity-60' : ''}`}
                  title={`${item.title} · ${item.time}`}>{item.title}</span>)}
                {items.length > 3 && <span className="px-1 text-[10px] text-muted">+{items.length - 3}</span>}
              </span>
            </button>
          })}
        </div>
      </Card>

      <div className="space-y-3">
        <Card className="p-3">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><CalendarDays size={15} className="text-accent" /> Eventos do dia</h2>
          <p className="mb-2 text-xs text-muted">{new Date(`${selectedDate}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</p>
          {selectedItems.length ? <div className="space-y-2">
            {selectedItems.map((item) => <button key={item.id} type="button" onClick={() => openDetail(item)}
              className="w-full rounded-lg border border-border bg-surface-2/40 p-2 text-left transition-colors hover:border-accent/50">
              <span className="flex flex-wrap items-center gap-1">
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${colorOf(item.category)}`}>{labelOf(item.category)}</span>
                {item.canceled && <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">Cancelado</span>}
              </span>
              <span className="mt-1 block text-sm font-semibold">{item.title}</span>
              <span className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-muted"><span><Clock size={11} className="inline" /> {item.time}</span><span><MapPin size={11} className="inline" /> {item.location}</span></span>
              {item.source === 'group' && <span className="mt-0.5 block text-[10px] text-sky-300">Ensaio do grupo {item.groupName}</span>}
            </button>)}
          </div> : <p className="py-3 text-center text-xs text-muted">Nenhum evento neste dia.</p>}
        </Card>

        <Card className="p-3">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><CalendarCheck size={15} className="text-accent" /> Próximos eventos</h2>
          {upcoming.length ? <ul className="space-y-1.5">
            {upcoming.map((item) => <li key={item.id}>
              <button type="button" onClick={() => openDetail(item)} className="flex w-full items-center gap-2 rounded-md p-1.5 text-left text-xs hover:bg-surface-2">
                <span className="w-12 shrink-0 font-mono text-[11px] text-muted">{item.date.slice(5).replace('-', '/')}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{item.title}</span>
                <span className="text-[10px] text-muted">{item.time}</span>
              </button>
            </li>)}
          </ul> : <p className="py-3 text-center text-xs text-muted">Nenhum evento futuro.</p>}
        </Card>
      </div>
    </div>

    <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar evento' : 'Novo evento'} wide>
      {form && <div className="space-y-3">
        <Field label="Título" aria-label="Título do evento" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Culto de domingo" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Data" type="date" aria-label="Data do evento" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <Field label="Hora" type="time" aria-label="Hora do evento" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          <Field label="Fim" type="time" aria-label="Hora de fim do evento" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
        </div>
        <Field label="Local" aria-label="Local do evento" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Sala, endereço ou online" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Categoria" aria-label="Categoria do evento" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ChurchEventCategory })}>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </Select>
          <Select label="Recorrência" aria-label="Recorrência do evento" value={form.recurring} onChange={(e) => setForm({ ...form, recurring: e.target.value as Draft['recurring'] })}>
            <option value="none">Não repete</option><option value="weekly">Semanal</option><option value="monthly">Mensal</option>
          </Select>
        </div>
        <Textarea label="Descrição" aria-label="Descrição do evento" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setForm(null)}>Cancelar</Button>
          <Button variant="primary" aria-label="Salvar evento" onClick={save}><Check size={14} /> Salvar evento</Button>
        </div>
      </div>}
    </Modal>

    <Modal open={!!detail} onClose={() => setDetailId(null)} title={detail?.title || 'Evento'}>
      {detail && <div className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-2">
          <span className={`rounded px-2 py-1 text-xs font-semibold ${colorOf(detail.category)}`}>{labelOf(detail.category)}</span>
          {detail.canceled && <span className="rounded bg-rose-500/20 px-2 py-1 text-xs font-semibold text-rose-300">Cancelado</span>}
        </div>
        <p className="flex items-center gap-2 text-muted"><CalendarDays size={14} /> {new Date(`${detail.date}T12:00:00`).toLocaleDateString('pt-BR')} · {detail.time}</p>
        <p className="flex items-center gap-2 text-muted"><MapPin size={14} /> {detail.location}</p>
        <p className="flex items-center gap-2 text-muted"><Users size={14} /> {detail.confirmedCount} confirmação(ões)</p>
        {detail.cancellationReason && <p className="rounded-md bg-rose-500/10 p-2 text-xs text-rose-300">Motivo: {detail.cancellationReason}</p>}
        {detail.source === 'group' && <p className="rounded-md bg-sky-500/10 p-2 text-xs text-sky-300">Este ensaio pertence ao grupo {detail.groupName}. Abra o grupo para confirmar presença.</p>}
        {churchDetail && <>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={confirmed ? 'primary' : 'ghost'} aria-label={`Confirmar presença em ${detail.title}`}
              onClick={() => { store.toggleChurchEventRsvp(detail.id, myEmail); toast('success', confirmed ? 'Presença removida.' : 'Presença confirmada.') }}>
              <Check size={14} /> {confirmed ? 'Presença confirmada' : 'Confirmar presença'}
            </Button>
            <Button size="sm" aria-label={`Editar evento ${detail.title}`} onClick={() => { setForm({ id: churchDetail.id, title: churchDetail.title, date: churchDetail.date, startTime: churchDetail.startTime, endTime: churchDetail.endTime || '', location: churchDetail.location, category: churchDetail.category, recurring: churchDetail.recurring || 'none', description: churchDetail.description || '' }); setDetailId(null) }}>
              <Pencil size={14} /> Editar
            </Button>
            {!detail.canceled && <Button size="sm" aria-label={`Cancelar evento ${detail.title}`} onClick={() => { store.cancelChurchEvent(detail.id, 'Cancelado pelo responsável'); toast('info', 'Evento cancelado.') }}>
              <Ban size={14} /> Cancelar
            </Button>}
            <Button size="sm" variant="danger" aria-label={`Excluir evento ${detail.title}`} onClick={() => { if (confirm(`Excluir “${detail.title}”?`)) { store.deleteChurchEvent(detail.id); setDetailId(null) } }}>
              <Trash2 size={14} /> Excluir
            </Button>
          </div>
        </>}
        <Link className="link text-xs" to="/groups" onClick={() => setDetailId(null)}>Ver meus grupos →</Link>
      </div>}
    </Modal>
  </div>
}
