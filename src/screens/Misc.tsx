import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ban, BookOpen, CalendarClock, CalendarDays, Camera, ChevronDown, ChevronRight, CircleCheck, CircleHelp, Cloud, Download, ExternalLink, Globe2, Link2, Loader2, MessageCircle, Mic2, Music2, NotebookPen, PencilLine, RefreshCw, Search, Send, Settings, Shuffle, Sparkles, Target, Trash2, Upload, Users, Vote } from 'lucide-react'
import { useDb, store } from '../lib/store'
import { localIdentity, roleLabel, useAuth, type AuthSession } from '../lib/auth'
import { buildChordCatalog, transposeSheet, KEYS } from '../lib/chords'
import { parseSongSections, scrollToSongSection } from '../lib/songSections'
import { detectBpmFromFile } from '../lib/bpm'
import { suggestProgressions, searchCatalog, cleanLyrics, parsePastedSong, type Mood } from '../lib/tools'
import { Button, Card, EmptyState, Field, Modal, PageTitle, Select, Switch, Tabs, Textarea, useToast } from '../components/ui'
import ChordSheet from '../components/ChordSheet'
import SheetSectionControls from '../components/SheetSectionControls'
import CloudBadge from '../components/CloudBadge'
import ImportLinkDialog from '../components/ImportLinkDialog'
import { importOnlineResult, refineQueryWithAI, searchOnline, type OnlineResult } from '../lib/aiSearch'
import { youtubeUrl, type PreparedChord } from '../lib/importLink'
import type { UserProfile } from '../lib/types'
import { maskPhone, resizePhoto } from '../lib/photo'
import { attendanceStats, isGroupMember, isGroupOwner, groupRoster, norm, pendingInvite, pendingRequest, visibleRepertoires } from '../lib/groupAccess'
import { ageFromBirthDate } from '../lib/age'
import { CITY_OPTIONS, INSTRUMENT_OPTIONS, LANGUAGE_OPTIONS, withLanguageOption, withOption } from '../lib/profileOptions'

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
  const { session } = useAuth()
  const toast = useToast()
  const email = norm(session?.email || '')
  const [openId, setOpenId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [newMembers, setNewMembers] = useState('1')
  const [newPhoto, setNewPhoto] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [requestMessage, setRequestMessage] = useState('')
  const [eventTitle, setEventTitle] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [eventTime, setEventTime] = useState('')
  const [eventLocation, setEventLocation] = useState('')
  const [eventRoles, setEventRoles] = useState<string[]>(['Instrumentos', 'Voz'])
  const [venueName, setVenueName] = useState('')
  const [announcementText, setAnnouncementText] = useState('')
  const [checklistLabel, setChecklistLabel] = useState('')
  const [songToShare, setSongToShare] = useState('')
  const [linkTitle, setLinkTitle] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [goalLabel, setGoalLabel] = useState('')
  const [goalTarget, setGoalTarget] = useState('12')
  const [noteTitle, setNoteTitle] = useState('')
  const [noteBody, setNoteBody] = useState('')
  const [checklistAssignee, setChecklistAssignee] = useState('')
  const [checklistDue, setChecklistDue] = useState('')
  const EVENT_ROLES = ['Instrumentos', 'Voz', 'Coral', 'Teclado', 'Guitarra', 'Bateria', 'Baixo', 'Percussão']

  const group = db.groups.find((g) => g.id === openId)
  const editing = db.groups.find((g) => g.id === editingId)
  const member = group ? isGroupMember(group, email) : false
  const owner = group ? isGroupOwner(group, email) : false
  const shared = group ? visibleRepertoires(db, email).filter((r) => r.groupId === group.id) : []
  const sharedSongs = new Set(shared.flatMap((r) => r.songs.map((s) => s.songId)))

  async function pickGroupPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
      toast('error', 'Escolha uma imagem de até 8 MB.')
      return
    }
    try {
      return await resizePhoto(file)
    } catch {
      toast('error', 'Não foi possível abrir essa imagem.')
      return undefined
    }
  }

  function openGroup(id: string) {
    setOpenId(id)
    setInviteEmail(''); setRequestMessage('')
    setEventTitle(''); setEventDate(''); setEventTime(''); setEventLocation('')
  }

  return <div><PageTitle title="Meus grupos" subtitle="Equipes, coros e comunidades que compartilham cifras. Entrada por convite ou solicitação, com conteúdo só para membros." />
    <Card className="mb-3 grid gap-3 p-4 md:grid-cols-4">
      <Field label="Nome do grupo" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nome da equipe" />
      <Field label="Membros" type="number" min={1} value={newMembers} onChange={(e) => setNewMembers(e.target.value)} />
      <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-muted transition-colors hover:border-accent/50 hover:text-text">
        {newPhoto ? <img src={newPhoto} alt="Prévia da imagem do grupo" className="h-8 w-8 shrink-0 rounded-md object-cover ring-1 ring-border" /> : <Camera size={18} className="shrink-0" />}
        <span className="truncate">{newPhoto ? 'Imagem escolhida' : 'Imagem do grupo'}</span>
        <input type="file" accept="image/*" aria-label="Imagem de identidade do grupo" className="sr-only"
          onChange={async (e) => { const data = await pickGroupPhoto(e); if (data) setNewPhoto(data) }} />
      </label>
      <Button variant="primary" disabled={!newName.trim()} onClick={() => {
        store.addGroup({ name: newName.trim(), members: Math.max(1, Number(newMembers) || 1), status: 'active', description: 'Grupo criado neste dispositivo.', photo: newPhoto || undefined, ownerEmail: email || undefined, memberEmails: email ? [email] : [], joinPolicy: 'request', invites: [], requests: [], events: [] })
        setNewName(''); setNewMembers('1'); setNewPhoto('')
        toast('success', 'Grupo criado neste dispositivo. Você é o responsável.')
      }}>Novo grupo</Button>
    </Card>

    <div className="grid gap-3 md:grid-cols-2">
      {db.groups.map((g) => {
        const member = isGroupMember(g, email)
        const owner = isGroupOwner(g, email)
        const invite = pendingInvite(g, email)
        const request = pendingRequest(g, email)
        return <Card key={g.id} className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {g.photo ? <img src={g.photo} alt="Imagem do grupo" className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-border" /> : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent"><Users size={20} /></span>}
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold">{g.name}</h2>
                <p className="text-[11px] text-muted">{owner ? 'Responsável' : member ? 'Membro' : g.joinPolicy === 'invite' ? 'Somente por convite' : 'Aberto a solicitações'}</p>
              </div>
            </div>
            <span className="chip text-success">{g.status === 'active' ? 'Ativo' : g.status}</span>
          </div>
          <p className="mt-1 text-sm text-muted">{g.description}</p>
          <p className="mt-3 text-xs text-muted">{groupRoster(g).length} membro(s) · {visibleRepertoires(db, email).filter((r) => r.groupId === g.id).length} repertório(s) compartilhado(s)</p>

          <div className="mt-3 flex flex-wrap gap-2">
            {invite && <>
              <Button size="sm" variant="primary" onClick={() => { store.acceptGroupInvite(g.id, email); toast('success', 'Convite aceito. Você entrou no grupo.') }}>Aceitar convite</Button>
              <Button size="sm" onClick={() => { store.declineGroupInvite(g.id, email); toast('info', 'Convite recusado.') }}>Recusar convite</Button>
            </>}
            {!member && !invite && (g.joinPolicy !== 'invite') && <Button size="sm" variant="primary" disabled={!!request} onClick={() => { store.requestGroupJoin(g.id, email, session?.name || 'Usuário', requestMessage); toast('success', 'Solicitação enviada ao responsável.') }}>{request ? 'Solicitação enviada' : 'Solicitar entrada'}</Button>}
            {!member && !invite && g.joinPolicy === 'invite' && <span className="text-xs text-muted">Peça ao responsável para enviar um convite.</span>}
            {member && <>
              <Button size="sm" variant="primary" onClick={() => openGroup(g.id)}>Entrar</Button>
              {owner && <Button size="sm" onClick={() => { setEditingId(g.id); setNewPhoto(g.photo || '') }}><PencilLine size={13} /> Editar grupo</Button>}
            </>}
            {member && <>
              <label aria-label="Editar imagem do grupo" title="Editar imagem do grupo" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border text-muted transition-colors hover:border-accent/50 hover:text-accent">
                <Camera size={15} />
                <input type="file" accept="image/*" aria-label={`Escolher imagem do grupo ${g.name}`} className="sr-only"
                  onChange={async (e) => { const data = await pickGroupPhoto(e); if (data) { store.updateGroup(g.id, { photo: data }); toast('success', 'Imagem do grupo atualizada.') } }} />
              </label>
              <Button size="sm" onClick={() => openGroup(g.id)}>Stats</Button>
              <Button size="sm" onClick={() => openGroup(g.id)}><CalendarDays size={13} /> Agenda</Button>
            </>}
          </div>
        </Card>
      })}
    </div>

    <Modal open={!!group} onClose={() => setOpenId(null)} title={group?.name || 'Grupo'}>
      {group && <div className="space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['Membros', groupRoster(group).length],
            ['Ensaios', (group.events || []).filter((ev) => !ev.canceled).length],
            ['Repertórios', shared.length],
            ['Check-ins', (group.events || []).reduce((sum, ev) => sum + (ev.checkedInEmails || []).length, 0)],
          ].map(([label, value]) => <div key={String(label)} className="rounded-lg border border-border bg-surface-2 px-3 py-2">
            <p className="text-lg font-bold leading-none text-accent">{value}</p><p className="mt-1 text-[11px] text-muted">{label}</p>
          </div>)}
        </div>

        <div className="flex items-center gap-3 rounded-md border border-border bg-surface-2 p-3">
          {group.photo ? <img src={group.photo} alt="Imagem do grupo" className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-border" /> : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent"><Users size={22} /></span>}
          <div className="min-w-0 flex-1">
            <p className="font-medium">Identidade do grupo</p>
            <p className="text-xs text-muted">Responsável: {group.ownerEmail || 'não definido'} · entrada {group.joinPolicy === 'invite' ? 'somente por convite' : 'por solicitação'}</p>
          </div>
          {isGroupOwner(group, email) && <>
            <label aria-label="Editar imagem do grupo" title="Editar imagem do grupo" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-border text-muted transition-colors hover:border-accent/50 hover:text-accent">
              <Camera size={16} />
              <input type="file" accept="image/*" aria-label="Escolher nova imagem do grupo" className="sr-only"
                onChange={async (e) => { const data = await pickGroupPhoto(e); if (data) { store.updateGroup(group.id, { photo: data }); toast('success', 'Imagem do grupo atualizada.') } }} />
            </label>
            {group.photo && <button type="button" aria-label="Remover imagem do grupo" title="Remover imagem do grupo" onClick={() => { store.updateGroup(group.id, { photo: '' }); toast('success', 'Imagem do grupo removida.') }} className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted transition-colors hover:border-danger/50 hover:text-danger"><Trash2 size={16} /></button>}
          </>}
        </div>

        {isGroupOwner(group, email) && <div className="rounded-md border border-border p-3">
          <p className="mb-2 font-medium">Convidar membro</p>
          <div className="flex flex-wrap gap-2">
            <Field className="!min-w-[220px] flex-1" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="email@exemplo.com" aria-label="E-mail para convidar" />
            <Button size="sm" variant="primary" disabled={!inviteEmail.trim()} onClick={() => { store.sendGroupInvite(group.id, norm(inviteEmail), email); setInviteEmail(''); toast('success', 'Convite enviado neste dispositivo.') }}><Send size={13} /> Convidar membro</Button>
          </div>
          {!!group.invites?.length && <p className="mt-2 text-xs text-muted">Convites pendentes: {group.invites.map((i) => i.email).join(', ')}</p>}
        </div>}

        {isGroupOwner(group, email) && !!group.requests?.length && <div className="rounded-md border border-border p-3">
          <p className="mb-2 font-medium">Solicitações de entrada</p>
          <ul className="space-y-2">{group.requests.map((r) => <li key={r.email} className="flex flex-wrap items-center gap-2 rounded-sm bg-surface-2 p-2">
            <div className="min-w-0 flex-1"><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.email}{r.message ? ` · ${r.message}` : ''}</p></div>
            <Button size="sm" variant="primary" onClick={() => { store.reviewGroupRequest(group.id, r.email, true); toast('success', `${r.name} entrou no grupo.`) }}>Aprovar</Button>
            <Button size="sm" onClick={() => { store.reviewGroupRequest(group.id, r.email, false); toast('info', 'Solicitação recusada.') }}>Recusar</Button>
          </li>)}</ul>
        </div>}

        <div className="rounded-md border border-border p-3">
          <p className="mb-2 font-medium">Membros do grupo</p>
          <ul className="space-y-1">{groupRoster(group).map((memberEmail) => <li key={memberEmail} className="flex items-center justify-between rounded-sm bg-surface-2 px-2 py-1.5 text-xs">
            <span>{memberEmail}</span>
            {isGroupOwner(group, email) && memberEmail !== norm(group.ownerEmail || '') && <button type="button" aria-label={`Remover ${memberEmail}`} onClick={() => { store.removeGroupMember(group.id, memberEmail); toast('success', 'Membro removido.') }} className="text-muted hover:text-danger"><Trash2 size={13} /></button>}
          </li>)}</ul>
        </div>

        {member && <div className="rounded-md border border-border p-3">
          <p className="mb-1 font-medium">Repertórios do grupo</p>
          {shared.length ? <ul className="space-y-1">{shared.map((r) => <li key={r.id}><Link className="link" to={`/repertoire?id=${r.id}`} onClick={() => setOpenId(null)}>{r.name} · {r.songs.length} música(s)</Link></li>)}</ul> : <p className="text-xs text-muted">Nenhum repertório compartilhado com este grupo.</p>}
        </div>}

        {member && <div className="rounded-md border border-border p-3">
          <p className="mb-2 font-medium">Convites de ensaio</p>
          {!!group.events?.length && <ul className="mb-3 space-y-2">{group.events.map((ev) => <li key={ev.id} className="flex flex-wrap items-center gap-2 rounded-sm bg-surface-2 p-2">
            <div className="min-w-0 flex-1">
              <p className={`font-medium ${ev.canceled ? 'text-danger line-through' : ''}`}>{ev.title}</p>
              <p className="text-xs text-muted">{[ev.date, ev.time, ev.location].filter(Boolean).join(' · ')} · {ev.confirmedEmails.length} confirmado(s)</p>
              {!!ev.roles?.length && <p className="text-[11px] text-accent">Funções: {ev.roles.join(', ')}</p>}
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1 text-[11px] text-muted"><CalendarDays size={12} /> Repertório do dia
                  <Select className="!h-7 !w-auto !text-[11px]" aria-label={`Repertório do dia em ${ev.title}`} value={ev.repertoireId || ''}
                    onChange={(e) => { store.setEventRepertoire(group.id, ev.id, e.target.value); toast('success', 'Repertório do dia definido.') }}>
                    <option value="">Sem repertório</option>
                    {db.repertoires.filter((r) => r.groupId === group.id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </Select>
                </label>
                <label className="flex items-center gap-1 text-[11px] text-muted"><CalendarClock size={12} /> Repetição
                  <Select className="!h-7 !w-auto !text-[11px]" aria-label={`Repetição do ensaio ${ev.title}`} value={ev.recurrence || 'none'}
                    onChange={(e) => { store.setEventRecurrence(group.id, ev.id, e.target.value as 'none' | 'weekly' | 'biweekly'); toast('success', 'Repetição atualizada.') }}>
                    <option value="none">Único</option><option value="weekly">Semanal</option><option value="biweekly">Quinzenal</option>
                  </Select>
                </label>
                {ev.confirmedEmails.includes(email) && <button type="button" aria-label={`Fazer check-in em ${ev.title}`} onClick={() => { store.checkInEvent(group.id, ev.id, email); toast('success', 'Check-in registrado.') }}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-400/40 px-2 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-400/10"><CircleCheck size={12} /> Check-in</button>}
                {!!ev.checkedInEmails?.length && <span className="text-[11px] text-muted">{ev.checkedInEmails.length} check-in(s)</span>}
              </div>
              {ev.canceled && <p className="text-xs font-semibold text-danger">Cancelado{ev.cancellationReason ? ` — ${ev.cancellationReason}` : ''}</p>}
              {ev.completed && <p className="text-xs font-semibold text-emerald-300">Ensaio realizado</p>}
              {ev.confirmedEmails.includes(email) && <div className="mt-1 flex flex-wrap gap-2">
                {EVENT_ROLES.filter((role) => ev.roles?.includes(role)).map((role) => <label key={role} className="flex items-center gap-1 text-[11px]">
                  <input type="checkbox" aria-label={`Minha função ${role} em ${ev.title}`} checked={(ev.rsvpRoles?.[email] || []).includes(role)}
                    onChange={() => store.toggleEventRole(group.id, ev.id, email, role)} className="h-3 w-3 accent-[var(--color-accent)]" />{role}
                </label>)}
              </div>}
            </div>
            {!ev.canceled && <Button size="sm" variant={ev.confirmedEmails.includes(email) ? 'primary' : 'secondary'} onClick={() => { store.toggleEventRsvp(group.id, ev.id, email); toast('success', ev.confirmedEmails.includes(email) ? 'Presença cancelada.' : 'Presença confirmada.') }}>{ev.confirmedEmails.includes(email) ? 'Presença confirmada' : 'Confirmar presença'}</Button>}
            {owner && !ev.canceled && <>
              <button type="button" aria-label={`Rodízio de funções em ${ev.title}`} title="Distribuir funções automaticamente" onClick={() => { store.rotateEventRoles(group.id, ev.id); toast('success', 'Funções distribuídas entre os confirmados.') }} className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted transition-colors hover:border-accent/50 hover:text-accent"><RefreshCw size={14} /></button>
              <button type="button" aria-label={`Concluir ensaio ${ev.title}`} title="Marcar como realizado" onClick={() => { store.completeEvent(group.id, ev.id); toast('success', 'Ensaio marcado como realizado.') }} className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted transition-colors hover:border-emerald-400/50 hover:text-emerald-300"><CircleCheck size={14} /></button>
              <button type="button" aria-label={`Cancelar ensaio ${ev.title}`} title="Cancelar ensaio" onClick={() => { store.cancelGroupEvent(group.id, ev.id, 'Cancelado pelo responsável'); toast('info', 'Ensaio cancelado. Aviso exibido na home.') }} className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted transition-colors hover:border-danger/50 hover:text-danger"><Ban size={14} /></button>
            </>}
          </li>)}</ul>}
          {isGroupOwner(group, email) && <div className="flex flex-wrap gap-2">
            <Field className="!min-w-[160px] flex-1" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Título do ensaio" aria-label="Título do ensaio" />
            <Field className="!w-36" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} aria-label="Data do ensaio" />
            <Field className="!w-24" type="time" value={eventTime} onChange={(e) => setEventTime(e.target.value)} aria-label="Hora do ensaio" />
            <Field className="!min-w-[140px] flex-1" value={eventLocation} onChange={(e) => setEventLocation(e.target.value)} placeholder="Local" aria-label="Local do ensaio" />
            <Button size="sm" variant="primary" disabled={!eventTitle.trim() || !eventDate || eventRoles.length < 2} onClick={() => { store.addGroupEvent(group.id, { title: eventTitle.trim(), date: eventDate, time: eventTime, location: eventLocation, roles: eventRoles }); setEventTitle(''); setEventDate(''); setEventTime(''); setEventLocation(''); toast('success', 'Ensaio criado para os membros.') }}><CalendarDays size={13} /> Novo ensaio</Button>
            <div className="w-full">
              <p className="mb-1 text-[11px] font-semibold text-muted">Funções do ensaio — escolha 2 ou mais</p>
              <div className="flex flex-wrap gap-3">
                {EVENT_ROLES.map((role) => <label key={role} className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" aria-label={`Função ${role}`} checked={eventRoles.includes(role)}
                    onChange={() => setEventRoles((prev) => prev.includes(role) ? prev.filter((item) => item !== role) : [...prev, role])}
                    className="h-3.5 w-3.5 accent-[var(--color-accent)]" />
                  {role}
                </label>)}
              </div>
              {eventRoles.length < 2 && <p className="mt-1 text-[11px] text-danger">Selecione pelo menos duas funções.</p>}
            </div>
          </div>}
        </div>}

        {member && <div className="space-y-3 rounded-md border border-accent/30 bg-accent/5 p-3">
          <p className="font-semibold text-accent">Ferramentas do grupo</p>

          <div>
            <p className="mb-1 text-xs font-semibold">1. Localistas — locais de ensaio</p>
            <div className="flex flex-wrap gap-2">
              <Field className="!min-w-[180px] flex-1" value={venueName} onChange={(e) => setVenueName(e.target.value)} placeholder="Sala, igreja, endereço" aria-label="Novo local de ensaio" />
              <Button size="sm" disabled={!venueName.trim()} onClick={() => { store.addVenue(group.id, venueName); setVenueName(''); toast('success', 'Local adicionado.') }}>Adicionar local</Button>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">{(group.venues || []).map((venue) => <span key={venue} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-1 text-[11px]">{venue}
              {owner && <button type="button" aria-label={`Remover local ${venue}`} onClick={() => store.removeVenue(group.id, venue)} className="text-muted hover:text-danger"><Trash2 size={11} /></button>}
            </span>)}</div>
          </div>

          <div>
            <p className="mb-1 text-xs font-semibold">2. Avisos do grupo</p>
            <div className="flex flex-wrap gap-2">
              <Field className="!min-w-[180px] flex-1" value={announcementText} onChange={(e) => setAnnouncementText(e.target.value)} placeholder="Aviso para todos os membros" aria-label="Texto do aviso" />
              <Button size="sm" disabled={!announcementText.trim()} onClick={() => { store.addAnnouncement(group.id, announcementText, email); setAnnouncementText(''); toast('success', 'Aviso publicado.') }}>Publicar aviso</Button>
            </div>
            <ul className="mt-1 space-y-1">{(group.announcements || []).map((item) => <li key={item.id} className="flex items-center justify-between gap-2 rounded-sm bg-surface-2 px-2 py-1 text-xs">
              <span><span className="text-muted">{item.author || 'Membro'}: </span>{item.text}{item.pinned ? <span className="ml-1 rounded bg-amber-400/15 px-1 text-[10px] font-bold text-amber-300">Fixado</span> : ''}</span>
              <span className="flex items-center gap-2">
                {(owner || norm(item.author) === email) && <button type="button" aria-label={`Fixar aviso ${item.id}`} onClick={() => store.pinAnnouncement(group.id, item.id)} className="text-muted hover:text-amber-300"><Sparkles size={11} /></button>}
                {(owner || norm(item.author) === email) && <button type="button" aria-label={`Remover aviso ${item.id}`} onClick={() => store.removeAnnouncement(group.id, item.id)} className="text-muted hover:text-danger"><Trash2 size={11} /></button>}
              </span>
            </li>)}</ul>
          </div>

          <div>
            <p className="mb-1 text-xs font-semibold">3. Checklist de ensaio</p>
            <div className="flex flex-wrap gap-2">
              <Field className="!min-w-[180px] flex-1" value={checklistLabel} onChange={(e) => setChecklistLabel(e.target.value)} placeholder="Ex.: Teclado, cabo XLR" aria-label="Item do checklist" />
              <Button size="sm" disabled={!checklistLabel.trim()} onClick={() => { store.toggleChecklistItem(group.id, checklistLabel); setChecklistLabel(''); toast('success', 'Item adicionado ao checklist.') }}>Adicionar item</Button>
            </div>
            <ul className="mt-1 space-y-1">{(group.checklist || []).map((item) => <li key={item.label} className="rounded-sm bg-surface-2 px-2 py-1">
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" aria-label={`Checklist ${item.label}`} checked={item.done} onChange={() => store.toggleChecklistItem(group.id, item.label)} className="h-3.5 w-3.5 accent-[var(--color-accent)]" />
                <span className={item.done ? 'text-muted line-through' : ''}>{item.label}</span>
                {item.assignee && <span className="rounded bg-accent/15 px-1 text-[10px] text-accent">{item.assignee}{item.dueDate ? ` · ${item.dueDate}` : ''}</span>}</label>
              <div className="mt-1 flex flex-wrap gap-1">
                <Select className="!h-7 !w-auto !text-[11px]" aria-label={`Responsável por ${item.label}`} value={item.assignee || checklistAssignee}
                  onChange={(e) => { setChecklistAssignee(e.target.value); if (e.target.value) store.assignChecklistItem(group.id, item.label, e.target.value, checklistDue) }}>
                  <option value="">Sem responsável</option>{groupRoster(group).map((person) => <option key={person} value={person}>{person}</option>)}
                </Select>
                <input type="date" aria-label={`Prazo de ${item.label}`} value={item.dueDate || checklistDue} onChange={(e) => { setChecklistDue(e.target.value); if (item.assignee) store.assignChecklistItem(group.id, item.label, item.assignee, e.target.value) }} className="h-7 rounded border border-border bg-surface px-1 text-[11px]" />
              </div>
            </li>)}</ul>
          </div>

          <div>
            <p className="mb-1 text-xs font-semibold">4. Repertório do grupo</p>
            <div className="flex flex-wrap gap-2">
              <Select className="!min-w-[180px] flex-1" value={songToShare} onChange={(e) => setSongToShare(e.target.value)} aria-label="Música para compartilhar">
                <option value="">Escolha uma música do acervo</option>
                {db.songs.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </Select>
              <Button size="sm" disabled={!songToShare} onClick={() => { store.toggleSharedSong(group.id, songToShare); toast('success', 'Repertório do grupo atualizado.') }}>Compartilhar</Button>
            </div>
            <p className="mt-1 text-[11px] text-muted">{(group.sharedSongIds || []).length} música(s) compartilhada(s) com o grupo.</p>
          </div>

          <div>
            <p className="mb-1 text-xs font-semibold">5. Contatos dos membros</p>
            <ul className="space-y-1">{groupRoster(group).map((memberEmail) => <li key={memberEmail} className="text-xs"><a className="link" href={`mailto:${memberEmail}`}>{memberEmail}</a></li>)}</ul>
          </div>

          <div>
            <p className="mb-1 text-xs font-semibold">6. Escala e funções</p>
            <p className="text-[11px] text-muted">Cada ensaio permite escolher instrumentos, voz e coral (2 ou mais opções). Os membros confirmados podem marcar suas funções na escala.</p>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><Link2 size={12} /> 7. Links úteis</p>
            <div className="flex flex-wrap gap-2">
              <Field className="!min-w-[140px] flex-1" value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} placeholder="Título do link" aria-label="Título do link" />
              <Field className="!min-w-[180px] flex-1" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://..." aria-label="Endereço do link" />
              <Button size="sm" disabled={!linkTitle.trim() || !linkUrl.trim()} onClick={() => { store.addGroupLink(group.id, linkTitle, linkUrl); setLinkTitle(''); setLinkUrl(''); toast('success', 'Link compartilhado com o grupo.') }}>Adicionar</Button>
            </div>
            <ul className="mt-1 space-y-1">{(group.links || []).map((link) => <li key={link.id} className="flex items-center justify-between gap-2 rounded-sm bg-surface-2 px-2 py-1 text-xs">
              <a className="link truncate" href={link.url} target="_blank" rel="noreferrer">{link.title}</a>
              <button type="button" aria-label={`Remover link ${link.id}`} onClick={() => store.removeGroupLink(group.id, link.id)} className="text-muted hover:text-danger"><Trash2 size={11} /></button>
            </li>)}</ul>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><Target size={12} /> 8. Metas do grupo</p>
            <div className="flex flex-wrap gap-2">
              <Field className="!min-w-[180px] flex-1" value={goalLabel} onChange={(e) => setGoalLabel(e.target.value)} placeholder="Ex.: 12 ensaios no mês" aria-label="Meta do grupo" />
              <Field className="!w-24" type="number" min={1} value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} aria-label="Alvo da meta" />
              <Button size="sm" disabled={!goalLabel.trim()} onClick={() => { store.addGroupGoal(group.id, goalLabel, Number(goalTarget) || 1); setGoalLabel(''); toast('success', 'Meta criada.') }}>Criar meta</Button>
            </div>
            <ul className="mt-1 space-y-1">{(group.goals || []).map((goal) => <li key={goal.id} className="flex items-center gap-2 rounded-sm bg-surface-2 px-2 py-1 text-xs">
              <span className="min-w-0 flex-1 truncate">{goal.label} <span className="text-muted">({goal.progress}/{goal.target})</span></span>
              <button type="button" aria-label={`Avançar meta ${goal.id}`} onClick={() => store.incrementGroupGoal(group.id, goal.id)} className="rounded border border-border px-2 text-accent hover:border-accent/50">+1</button>
            </li>)}</ul>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><NotebookPen size={12} /> 9. Ata de ensaio</p>
            <div className="flex flex-wrap gap-2">
              <Field className="!min-w-[140px] flex-1" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Título da ata" aria-label="Título da ata" />
              <Field className="!min-w-[180px] flex-1" value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="O que foi decidido" aria-label="Texto da ata" />
              <Button size="sm" disabled={!noteTitle.trim()} onClick={() => { store.addGroupNote(group.id, noteTitle, noteBody, email); setNoteTitle(''); setNoteBody(''); toast('success', 'Ata publicada.') }}>Publicar ata</Button>
            </div>
            <ul className="mt-1 space-y-1">{(group.notes || []).map((note) => <li key={note.id} className="flex items-start justify-between gap-2 rounded-sm bg-surface-2 px-2 py-1 text-xs">
              <span><strong>{note.title}</strong>{note.body ? ` — ${note.body}` : ''}</span>
              <button type="button" aria-label={`Remover ata ${note.id}`} onClick={() => store.removeGroupNote(group.id, note.id)} className="text-muted hover:text-danger"><Trash2 size={11} /></button>
            </li>)}</ul>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><CircleCheck size={12} /> 10. Presença e check-in</p>
            <p className="text-[11px] text-muted">Cada membro confirma presença no ensaio e faz check-in no dia. A home mostra a confirmação de cada um.</p>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><CalendarDays size={12} /> 11. Repertório do dia</p>
            <p className="text-[11px] text-muted">Escolha em cada ensaio qual repertório será usado; ele aparece no cartão da home e no convite.</p>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><CalendarClock size={12} /> 12. Ensaios recorrentes</p>
            <p className="text-[11px] text-muted">Defina repetição semanal ou quinzenal em cada ensaio.</p>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><RefreshCw size={12} /> 13. Rodízio de funções</p>
            <p className="text-[11px] text-muted">Distribua automaticamente duas funções entre os membros confirmados.</p>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><Sparkles size={12} /> 14. Aviso fixado</p>
            <p className="text-[11px] text-muted">Fixe o aviso mais importante para ele ficar no topo da lista.</p>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><CircleCheck size={12} /> 15. Ensaio realizado</p>
            <p className="text-[11px] text-muted">Ao concluir, o ensaio sai da sua agenda e entra no histórico do grupo.</p>
          </div>

          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-semibold"><Users size={12} /> 16. Estatística do grupo</p>
            {(() => { const stats = attendanceStats(group); return <p className="text-[11px] text-muted">{stats.confirmed} confirmação(ões) · {stats.checkedIn} check-in(s){stats.goal ? ` · Meta: ${stats.goal} (${stats.goalProgress})` : ''}</p> })()}
          </div>
        </div>}

        <p className="text-xs text-muted">Tudo é salvo neste dispositivo e enviado para a nuvem quando o Supabase está conectado. Somente membros veem repertórios, escalas e convites do grupo.</p>
      </div>}
    </Modal>

    <Modal open={!!editing} onClose={() => setEditingId(null)} title="Editar grupo">
      {editing && <div className="space-y-3 text-sm">
        <Field label="Nome" value={editing.name} onChange={(e) => store.updateGroup(editing.id, { name: e.target.value })} />
        <Field label="Descrição" value={editing.description} onChange={(e) => store.updateGroup(editing.id, { description: e.target.value })} />
        <Field label="Responsável (e-mail)" value={editing.ownerEmail || ''} onChange={(e) => store.updateGroup(editing.id, { ownerEmail: norm(e.target.value) })} placeholder="responsavel@exemplo.com" />
        <Select label="Entrada no grupo" value={editing.joinPolicy || 'request'} onChange={(e) => store.updateGroup(editing.id, { joinPolicy: e.target.value as 'invite' | 'request' })}>
          <option value="request">Solicitação de entrada (responsável aprova)</option>
          <option value="invite">Somente por convite</option>
        </Select>
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-muted">
          {newPhoto ? <img src={newPhoto} alt="Prévia da imagem do grupo" className="h-8 w-8 rounded-md object-cover" /> : <Camera size={16} />}
         Trocar imagem
          <input type="file" accept="image/*" aria-label="Escolher nova imagem do grupo" className="sr-only" onChange={async (e) => { const data = await pickGroupPhoto(e); if (data) { store.updateGroup(editing.id, { photo: data }); setNewPhoto(data) } }} />
        </label>
        <div className="flex justify-end"><Button variant="primary" onClick={() => { setEditingId(null); setNewPhoto(''); toast('success', 'Grupo atualizado.') }}>Concluir</Button></div>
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

/** Preenche só o que está vazio: nunca sobrescreve o que o usuário já cadastrou. */
function mergeGoogleProfile(user: UserProfile, session: AuthSession | null): Partial<UserProfile> {
  if (session?.provider !== 'google') return {}
  const next: Partial<UserProfile> = {}
  const defaultName = !user.name?.trim() || /^músico$/i.test(user.name.trim())
  if (defaultName && session.name) next.name = session.name
  if ((!user.email || user.email === 'musico@mrqcifras.local') && session.email) next.email = session.email
  if (!user.givenName && session.givenName) next.givenName = session.givenName
  if (!user.familyName && session.familyName) next.familyName = session.familyName
  if (!user.locale && session.locale) next.locale = session.locale
  if (user.emailVerified === undefined && session.emailVerified !== undefined) next.emailVerified = session.emailVerified
  if (!user.googleSub && session.googleSub) next.googleSub = session.googleSub
  if (!user.photo && !user.photoRemoved && session.picture) next.photo = session.picture
  return next
}

export function Account() {
  const db = useDb()
  const { session, signOut } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('profile')
  const [hideGooglePhoto, setHideGooglePhoto] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; birthDate?: string; phone?: string }>({})
  const [profile, setProfile] = useState(() => ({
    name: db.user.name || '', email: db.user.email, phone: db.user.phone || '',
    birthDate: db.user.birthDate || '', givenName: db.user.givenName || '', familyName: db.user.familyName || '',
    locale: db.user.locale || '', emailVerified: db.user.emailVerified ?? false, googleSub: db.user.googleSub || '',
    city: db.user.city || '', church: db.user.church || '', instrument: db.user.instrument || '',
    occupation: db.user.occupation || '', experience: db.user.experience || '', bio: db.user.bio || '',
    photo: db.user.photo || '', photoRemoved: db.user.photoRemoved ?? false,
  }))
  const googleSession = session?.provider === 'google' ? session : null

  const set = <K extends keyof typeof profile>(key: K, value: (typeof profile)[K]) => {
    setProfile((p) => ({ ...p, [key]: value }))
    if (key === 'name' || key === 'birthDate' || key === 'phone') {
      setErrors((prev) => ({ ...prev, [key]: undefined }))
    }
  }
  const photo = db.user.photo || (hideGooglePhoto || db.user.photoRemoved ? '' : session?.picture || '')
  const initials = (db.user.name || session?.name || '?').trim().slice(0, 2).toUpperCase()
  const age = ageFromBirthDate(profile.birthDate)
  const cityOptions = withOption(CITY_OPTIONS, profile.city)
  const instrumentOptions = withOption(INSTRUMENT_OPTIONS, profile.instrument)
  const languageOptions = withLanguageOption(LANGUAGE_OPTIONS, profile.locale)

  useEffect(() => {
    if (!googleSession) return
    const missing = mergeGoogleProfile(db.user, googleSession)
    if (Object.keys(missing).length === 0) return
    store.updateUser(missing)
    setProfile((p) => ({ ...p, ...missing }))
    toast('info', 'Dados do Google trazidos para o seu perfil.')
    // A importação acontece só quando a conta Google conectada muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleSession?.email, googleSession?.googleSub])

  function importGoogleProfile() {
    if (!googleSession) { toast('info', 'Entre com o Google para trazer seus dados.'); return }
    const missing = mergeGoogleProfile({ ...db.user, ...profile }, googleSession)
    if (Object.keys(missing).length === 0) { toast('info', 'Seus dados do Google já estão atualizados.'); return }
    store.updateUser(missing)
    setProfile((p) => ({ ...p, ...missing }))
    toast('success', 'Dados do Google atualizados.')
  }

  function saveProfile() {
    const nextErrors = {
      name: profile.name.trim() ? undefined : 'Recomendado',
      birthDate: profile.birthDate ? undefined : 'Recomendado',
      phone: profile.phone.trim() ? undefined : 'Recomendado',
    }
    const missing = Boolean(nextErrors.name || nextErrors.birthDate || nextErrors.phone)
    setErrors(nextErrors)
    store.updateUser(profile)
    toast(missing ? 'warning' : 'success', missing
      ? 'Perfil salvo. Recomendamos preencher nome, data de nascimento e telefone.'
      : 'Perfil salvo neste dispositivo.')
  }

  const tools = [
    { to: '/offline', label: 'Backup e exportação', desc: 'Salve tudo em JSON neste dispositivo.', icon: Download },
    { to: '/transpose', label: 'Transpor acordes', desc: 'Mude o tom sem alterar a letra.', icon: Shuffle },
    { to: '/importer', label: 'Importar cifras', desc: 'Traga arquivos e links para o acervo.', icon: Upload },
    { to: '/chords', label: 'Dicionário de acordes', desc: 'Consulte acordes e progressões.', icon: BookOpen },
    { to: '/settings', label: 'Preferências', desc: 'Ajuste tema, fonte e aparência.', icon: Settings },
    { to: '/help', label: 'Central de ajuda', desc: 'Dúvidas e atalhos do aplicativo.', icon: CircleHelp },
  ]

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) { toast('error', 'Escolha um arquivo de imagem.'); return }
    if (file.size > 8 * 1024 * 1024) { toast('error', 'Imagem muito grande. Use um arquivo até 8 MB.'); return }
    try {
      const data = await resizePhoto(file)
      store.updateUser({ photo: data, photoRemoved: false })
      set('photo', data)
      set('photoRemoved', false)
      setHideGooglePhoto(false)
      toast('success', 'Foto de perfil atualizada.')
    } catch (error) {
      toast('error', error instanceof Error ? error.message : 'Não foi possível atualizar a foto.')
    }
  }

  function removePhoto() {
    store.updateUser({ photo: '', photoRemoved: true })
    set('photo', '')
    set('photoRemoved', true)
    setHideGooglePhoto(true)
    toast('info', 'Foto de perfil removida.')
  }

  return <div><PageTitle title="Minha conta" subtitle="Seus dados, sua foto e atalhos para cuidar do acervo." />
    <Card className="mb-5 overflow-hidden">
      <div className="h-16 bg-gradient-to-r from-accent/25 via-accent/10 to-transparent sm:h-20" />
      <div className="flex flex-wrap items-end gap-4 px-5 pb-5">
        <div className="relative -mt-9 shrink-0">
          {photo
            ? <img src={photo} alt="Foto de perfil" className="h-20 w-20 rounded-full border-4 border-surface object-cover shadow-md" />
            : <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-surface bg-accent/15 text-xl font-bold text-accent shadow-md">{initials}</div>}
          <label aria-label="Trocar foto" title="Trocar foto" className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-surface bg-accent text-on-accent shadow transition-opacity hover:opacity-90">
            <Camera size={14} />
            <input type="file" accept="image/*" aria-label="Escolher foto de perfil" className="sr-only" onChange={(e) => { void pickPhoto(e) }} />
          </label>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold text-text">{db.user.name || session?.name}</h2>
          <p className="truncate text-sm text-muted">{db.user.email || session?.email}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="chip !border-accent !text-accent">{roleLabel(session ?? localIdentity())}</span>
            {session?.provider === 'google' && <span className="chip">Conta Google</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {photo && <Button size="sm" variant="ghost" aria-label="Remover foto" title="Remover foto" onClick={removePhoto}><Trash2 size={15} /></Button>}
          <Button size="sm" variant="secondary" onClick={() => { signOut(); toast('success', 'Você saiu da conta.') }}>Sair</Button>
        </div>
      </div>
      <div className="grid grid-cols-3 border-t border-border text-center">
        {[
          { value: db.songs.length, label: 'Cifras' },
          { value: db.repertoires.length, label: 'Repertórios' },
          { value: db.groups.length, label: 'Grupos' },
        ].map((stat) => <div key={stat.label} className="px-2 py-3">
          <div className="text-lg font-bold text-accent">{stat.value}</div>
          <div className="text-[11px] text-muted">{stat.label}</div>
        </div>)}
      </div>
    </Card>

    <section aria-labelledby="account-google-title" className="mb-5">
      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 id="account-google-title" className="text-sm font-semibold">Dados do Google</h2>
            <p className="text-xs text-muted">Informações trazidas da conta conectada.</p>
          </div>
          {googleSession && <Button size="sm" variant="secondary" onClick={importGoogleProfile}>
            <RefreshCw size={14} /> Atualizar do Google
          </Button>}
        </div>
        {googleSession ? <div className="grid gap-x-5 gap-y-2 text-sm sm:grid-cols-2">
          {[
            ['Nome', googleSession.name],
            ['Nome e sobrenome', [googleSession.givenName, googleSession.familyName].filter(Boolean).join(' ') || '—'],
            ['E-mail', googleSession.email],
            ['E-mail verificado', googleSession.emailVerified ? 'Sim' : 'Não'],
            ['Idioma', googleSession.locale || '—'],
            ['ID Google', googleSession.googleSub || '—'],
          ].map(([label, value]) => <div key={label} className="flex min-w-0 justify-between gap-3 border-b border-border py-1">
            <span className="shrink-0 text-muted">{label}</span>
            <span className="truncate text-right font-medium text-text">{value}</span>
          </div>)}
        </div> : <p className="text-sm text-muted">Entre com o Google para trazer automaticamente nome, e-mail e foto para o seu perfil.</p>}
      </Card>
    </section>

    <section aria-labelledby="account-tools-title" className="mb-5">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <h2 id="account-tools-title" className="text-sm font-semibold">Ferramentas úteis</h2>
        <span className="text-xs text-muted">Atalhos para o seu dia a dia</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map(({ to, label, desc, icon: Icon }) => <Link key={to} to={to} className="card flex items-center gap-3 p-3 transition-colors hover:border-accent hover:text-accent">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent"><Icon size={18} /></span>
          <span className="min-w-0"><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-muted">{desc}</span></span>
        </Link>)}
        <div className="card flex items-center gap-3 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent"><Cloud size={18} /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Supabase</span><span className="block text-xs text-muted">Sincronize seu acervo</span></span>
          <CloudBadge />
        </div>
      </div>
    </section>

    <Tabs value={tab} onChange={setTab} tabs={[{ id: 'profile', label: 'Perfil' }, { id: 'plan', label: 'Assinatura' }, { id: 'security', label: 'Segurança' }]} />
    {tab === 'profile' ? <Card className="max-w-3xl space-y-5 p-5">
      <div>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Dados cadastrais</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Nome completo *" data-field="name" required error={errors.name} value={profile.name} onChange={(e) => set('name', e.target.value)} />
          <div>
            <Field label="Data de nascimento *" data-field="birthDate" type="date" required error={errors.birthDate} value={profile.birthDate} onChange={(e) => set('birthDate', e.target.value)} />
            {age !== null && <span data-field="age" className="mt-1 block text-xs font-semibold text-accent">Idade: {age} anos</span>}
          </div>
          <Field label="E-mail" value={profile.email} disabled hint="O e-mail não pode ser alterado nesta versão." />
          <Field label="Telefone / WhatsApp *" data-field="phone" type="tel" inputMode="tel" required error={errors.phone} value={profile.phone} onChange={(e) => set('phone', maskPhone(e.target.value))} placeholder="(00) 00000-0000" />
          <Select label="Cidade" data-field="city" value={profile.city} onChange={(e) => set('city', e.target.value)}>
            {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
          </Select>
        </div>
      </div>
      <div>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Serviço e instrumento</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Igreja" value={profile.church} onChange={(e) => set('church', e.target.value)} placeholder="Nome da igreja" />
          <Select label="Instrumento" data-field="instrument" value={profile.instrument} onChange={(e) => set('instrument', e.target.value)}>
            {instrumentOptions.map((instrument) => <option key={instrument} value={instrument}>{instrument}</option>)}
          </Select>
          <Select label="Idioma" data-field="locale" value={profile.locale} onChange={(e) => set('locale', e.target.value)}>
            {languageOptions.map((language) => <option key={language.value} value={language.value}>{language.label}</option>)}
          </Select>
          <Field label="Ocupação" value={profile.occupation} onChange={(e) => set('occupation', e.target.value)} placeholder="Ex.: professor, músico" />
          <Field label="Experiência musical" value={profile.experience} onChange={(e) => set('experience', e.target.value)} placeholder="Ex.: 5 anos" />
        </div>
      </div>
      <div><Textarea label="Biografia" rows={3} value={profile.bio} onChange={(e) => set('bio', e.target.value)} placeholder="Conte um pouco sobre você" /></div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={saveProfile}>Salvar perfil</Button>
        <span className="text-xs text-muted">Recomendamos preencher nome, data de nascimento e telefone. O perfil é salvo mesmo assim, neste dispositivo.</span>
      </div>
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
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const result = useMemo(() => transposeSheet(text, semi), [text, semi])
  const sections = useMemo(() => parseSongSections(result), [result])
  return <div><PageTitle title="Transposição" subtitle="Transponha acordes sem alterar a letra." />
    <Card className="grid gap-4 p-4 lg:grid-cols-2">
      <div className="space-y-3">
        <Select label="Carregar cifra salva" value={songId} onChange={(e) => { setSongId(e.target.value); setActiveKey(null); const s = db.songs.find((x) => x.id === e.target.value); if (s) setText(s.content) }}>
          <option value="">Colar Manualmente</option>{db.songs.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </Select>
        <Textarea label="Cifra" rows={14} value={text} onChange={(e) => { setText(e.target.value); setActiveKey(null) }} placeholder={'C      G      Am     F\nCole aqui sua cifra'} />
        <div className="flex items-center gap-2"><Button onClick={() => setSemi((n) => n - 1)}>−</Button><span className="w-10 text-center font-mono text-accent">{semi > 0 ? `+${semi}` : semi}</span><Button onClick={() => setSemi((n) => n + 1)}>+</Button></div>
      </div>
      <div className="relative">
        <p className="mb-1 text-sm font-medium">Resultado</p>
        <ChordSheet ref={resultRef} content={result || '—'} className="scrollbar h-full min-h-80 overflow-auto rounded-sm bg-bg p-4" />
        <SheetSectionControls
          sections={sections.map((s) => ({ name: s.name, line: s.occurrence, key: s.key, label: s.label }))}
          activeKey={activeKey ?? undefined}
          compact
          onSelect={(item) => {
            const section = sections.find((s) => s.key === item.key)
            if (!section) return
            setActiveKey(section.key)
            scrollToSongSection(resultRef.current, result, section)
          }}
        />
      </div>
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

const MOODS: { id: Mood; label: string }[] = [
  { id: 'suave', label: 'Suave' }, { id: 'alegre', label: 'Alegre' }, { id: 'triste', label: 'Triste' },
  { id: 'solene', label: 'Solene' }, { id: 'energico', label: 'Energético' },
]

export function HarmonyGenerator() {
  const [key, setKey] = useState('C')
  const [mood, setMood] = useState<Mood>('suave')
  const [result, setResult] = useState<ReturnType<typeof suggestProgressions>>([])
  return <Placeholder title="Gerador de Harmonia" description="Progressões prontas para tocar, geradas no dispositivo — sem internet e sem chave de API.">
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Tom" value={key} onChange={(e) => setKey(e.target.value)}>{KEYS.map((k) => <option key={k} value={k}>{k}</option>)}</Select>
        <Select label="Clima" value={mood} onChange={(e) => setMood(e.target.value as Mood)}>{MOODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select>
      </div>
      <Button variant="primary" onClick={() => setResult(suggestProgressions(key, mood))}><Sparkles size={15} /> Gerar Harmonias</Button>
      {result.length > 0 && <div className="grid gap-2 sm:grid-cols-2">{result.map((p) => <Card key={p.name} className="p-3"><p className="text-sm font-medium text-accent">{p.name}</p><p className="mt-1 font-mono text-lg">{p.chords.join('  ')}</p></Card>)}</div>}
      <p className="text-xs text-muted">As progressões usam o tom escolhido e o clima desejado. Tudo é calculado localmente.</p>
    </div>
  </Placeholder>
}

export function AISongFinder() {
  const db = useDb()
  const nav = useNavigate()
  const toast = useToast()
  const [tab, setTab] = useState('search')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const cleanRef = useRef<HTMLDivElement>(null)
  const results = useMemo(() => searchCatalog(db.songs, query), [db.songs, query])
  const cleaned = useMemo(() => cleanLyrics(draft), [draft])
  const cleanSections = useMemo(() => parseSongSections(cleaned), [cleaned])

  const [onlineQuery, setOnlineQuery] = useState('')
  const [onlineSite, setOnlineSite] = useState('')
  const [useAI, setUseAI] = useState(true)
  const [onlineResults, setOnlineResults] = useState<OnlineResult[]>([])
  const [onlineStatus, setOnlineStatus] = useState('')
  const [onlineBusy, setOnlineBusy] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [selectedUrl, setSelectedUrl] = useState('')
  const [preview, setPreview] = useState<{ url: string; prepared: PreparedChord } | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)
  const visibleOnline = onlineSite ? onlineResults.filter((r) => r.site === onlineSite) : onlineResults
  const previewVideoUrl = preview ? youtubeUrl(preview.prepared.formato.youtube || '') : ''
  const previewVideoId = previewVideoUrl ? new URL(previewVideoUrl).searchParams.get('v') : null

  async function runOnlineSearch() {
    const original = onlineQuery.trim()
    if (!original || onlineBusy) return
    setOnlineBusy(true)
    setSelectedUrl('')
    setPreview(null)
    setOnlineResults([])
    setOnlineStatus('Buscando em vários sites…')
    try {
      const refined = useAI ? await refineQueryWithAI(original) : { query: original, used: false }
      setOnlineStatus(refined.used ? `Buscando em vários sites com IA: “${refined.query}”…` : 'Buscando em vários sites…')
      const found = await searchOnline(refined.query)
      setOnlineResults(found)
      setOnlineStatus(`${found.length} cifra(s) encontrada(s) na internet${refined.used ? ' (termo refinado por IA)' : ''}. Escolha uma abaixo.`)
    } catch (error) {
      setOnlineStatus(error instanceof Error ? error.message : 'Não foi possível buscar na internet.')
    } finally { setOnlineBusy(false) }
  }

  async function chooseResult(item: OnlineResult) {
    setSelectedUrl(item.url)
    setPreview(null)
    setPreviewBusy(true)
    setOnlineStatus(`Abrindo ${item.title}…`)
    try {
      const loaded = await importOnlineResult(item.url)
      setPreview(loaded)
      setOnlineStatus(`Cifra pronta para conferir: ${loaded.prepared.formato.titulo || item.title}. Nada foi salvo.`)
    } catch (error) {
      setOnlineStatus(error instanceof Error ? error.message : 'Não foi possível abrir esta cifra. Tente outro resultado.')
    } finally { setPreviewBusy(false) }
  }

  function saveOnline(openEditor = false) {
    if (!preview) return
    const content = preview.prepared.texto.trim()
    const title = (preview.prepared.formato.titulo || '').trim()
    if (!content || !title) { setOnlineStatus('Faltam título ou cifra para salvar.'); return }
    const key = (preview.prepared.formato.tom || '').trim()
    if (key && !/^[A-G][#b]?m?$/i.test(key)) { setOnlineStatus(`Tom “${key}” não reconhecido. Corrija na página de origem.`); return }
    const song = store.addSong({
      title, artist: preview.prepared.formato.artista || '', key: key || 'C', genre: '',
      type: 'normal', status: 'ready', timeSignature: '4/4', content: preview.prepared.texto,
      capo: preview.prepared.formato.capo, youtubeUrl: preview.prepared.formato.youtube,
      sourceUrl: preview.url, importedAt: new Date().toISOString(),
    })
    if (!song) { setOnlineStatus('Não foi possível salvar: verifique o espaço no dispositivo.'); return }
    toast('success', 'Cifra salva no acervo.')
    if (openEditor) nav(`/newsong?id=${song.id}`)
    else setOnlineStatus(`“${title}” salva no acervo. Escolha outra cifra ou continue procurando.`)
  }

  return <div><PageTitle title="Buscador de Músicas" subtitle="Procure nas suas cifras ou busque na internet e traga a cifra para o acervo."
    actions={<><span className="chip !border-accent !text-accent">Local</span><span className="chip !border-info !text-info">Internet + IA</span></>} />
    <Tabs value={tab} onChange={setTab} tabs={[{ id: 'search', label: 'Buscar nas cifras' }, { id: 'online', label: 'Buscar na internet' }, { id: 'lyrics', label: 'Limpar letras' }, { id: 'chords', label: 'Sugestões de acordes' }]} />
    {tab === 'search' ? <Card className="p-4 space-y-3">
      <Field value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Título, artista ou trecho da cifra" aria-label="Buscar" />
      <p className="text-xs text-muted">{results.length} resultado(s) no acervo local de {db.songs.length} cifras.</p>
      <div className="divide-y divide-border">{results.map((s) => <Link key={s.id} to={`/song?id=${s.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:text-accent"><span className="truncate">{s.title}</span><span className="shrink-0 text-xs text-muted">{s.artist || 'Sem artista'} · Tom {s.key}</span></Link>)}</div>
    </Card>
      : tab === 'online' ? <div className="space-y-3">
        <Card className="space-y-3 p-4">
          <div className="flex items-center gap-2"><Globe2 size={16} className="text-info" /><h2 className="text-sm font-bold">Buscar cifras na internet</h2></div>
          <p className="text-xs text-muted">Vários mecanismos são tentados em sequência. Os resultados são somados para você escolher. Importe apenas conteúdo que você tenha direito de usar.</p>
          <Field label="Título, artista ou trecho" value={onlineQuery} onChange={(e) => setOnlineQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void runOnlineSearch() }} placeholder="Ex.: Eu Só Quero Adorar Gerson Rufino" aria-label="Buscar na internet" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Filtrar site" value={onlineSite} onChange={(e) => setOnlineSite(e.target.value)} aria-label="Filtrar site">
              <option value="">Todos os sites</option><option value="cifraclub.com.br">Cifra Club</option><option value="cifras.com.br">Cifras.com.br</option><option value="bananacifras.com">Banana Cifras</option>
            </Select>
            <div className="flex items-end pb-2"><Switch checked={useAI} onChange={setUseAI} label="Usar IA para refinar a busca" /></div>
          </div>
           <div className="flex flex-wrap gap-2">
             <Button variant="primary" disabled={!onlineQuery.trim() || onlineBusy} onClick={() => void runOnlineSearch()}>
               {onlineBusy ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />} {onlineBusy ? 'Buscando…' : 'Buscar na internet'}
             </Button>
             <Button variant="secondary" onClick={() => setLinkOpen(true)}><Link2 size={15} /> Importar pelo link</Button>
           </div>
          <p className="text-xs text-info" role="status">{onlineStatus}</p>
        </Card>
        {!!visibleOnline.length && <Card className="p-4">
          <h3 className="mb-2 text-sm font-bold">Resultados — escolha uma cifra</h3>
          <div className="grid gap-2 lg:grid-cols-2">
            {visibleOnline.map((item) => <button key={item.url} type="button" onClick={() => void chooseResult(item)}
              className={`rounded-lg border p-3 text-left transition-colors ${selectedUrl === item.url ? 'border-info bg-info/10' : 'border-border bg-bg/40 hover:border-info/40'}`}>
              <span className="flex items-start justify-between gap-2"><span className="font-semibold">{item.title}</span><span className="shrink-0 rounded-full bg-info/15 px-2 py-0.5 text-[10px] text-info">{item.site}</span></span>
              {item.snippet && <span className="mt-1 block text-xs text-muted">{item.snippet}</span>}
              <span className="mt-2 flex items-center gap-1 text-xs text-accent">{selectedUrl === item.url ? 'Selecionada' : 'Escolher esta cifra'} <ExternalLink size={12} /></span>
            </button>)}
          </div>
          <a className="mt-2 inline-flex items-center gap-1 text-xs text-muted hover:text-accent" href={selectedUrl} target="_blank" rel="noreferrer">Ver página de origem <ExternalLink size={12} /></a>
        </Card>}
        {preview && <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Prévia: {preview.prepared.formato.titulo || selectedUrl}</h3>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => saveOnline(false)}><Upload size={15} /> Salvar como nova cifra</Button>
              <Button variant="primary" onClick={() => saveOnline(true)}><PencilLine size={15} /> Enviar para o editor</Button>
            </div>
           </div>
           <p className="text-xs text-muted">Artista: {preview.prepared.formato.artista || '—'} · Tom: {preview.prepared.formato.tom || '—'} · Capo: {preview.prepared.formato.capo ?? 0}</p>
           <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
             <a className="inline-flex items-center gap-1 text-muted hover:text-accent" href={preview.url} target="_blank" rel="noreferrer">Ver página de origem <ExternalLink size={12} /></a>
             {previewVideoUrl && <a className="inline-flex items-center gap-1 text-muted hover:text-accent" href={previewVideoUrl} target="_blank" rel="noreferrer">Abrir vídeo <ExternalLink size={12} /></a>}
           </div>
           {previewVideoId ? <div className="overflow-hidden rounded-lg border border-border bg-bg">
             <iframe
               className="aspect-video w-full"
               src={`https://www.youtube.com/embed/${previewVideoId}`}
               title={`Vídeo de ${preview.prepared.formato.titulo || 'música'}`}
               loading="lazy"
               allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
               allowFullScreen
             />
           </div> : <p className="rounded-md border border-border bg-bg/40 p-3 text-xs text-muted">Nenhum vídeo do YouTube foi encontrado para esta cifra.</p>}
           <ChordSheet content={preview.prepared.texto} className="scrollbar max-h-72 overflow-auto rounded-sm bg-bg p-4" />
          <Textarea label="Conferir e editar o texto antes de salvar" rows={10} value={preview.prepared.texto}
            onChange={(e) => setPreview({ ...preview, prepared: { ...preview.prepared, texto: e.target.value } })} />
        </Card>}
        {previewBusy && <p className="text-xs text-muted"><Loader2 size={14} className="mr-1 inline animate-spin" /> Abrindo cifra escolhida…</p>}
      </div>
        : tab === 'lyrics' ? <Card className="p-4 space-y-3">
          <Textarea label="Cole a letra ou cifra" rows={12} value={draft} onChange={(e) => { setDraft(e.target.value); setActiveKey(null) }} placeholder="Cole aqui o texto" />
          <div className="relative">
            <ChordSheet ref={cleanRef} content={cleaned || '—'} className="scrollbar min-h-40 overflow-auto rounded-sm bg-bg p-4" />
            <SheetSectionControls
              sections={cleanSections.map((s) => ({ name: s.name, line: s.occurrence, key: s.key, label: s.label }))}
              activeKey={activeKey ?? undefined}
              compact
              onSelect={(item) => {
                const section = cleanSections.find((s) => s.key === item.key)
                if (!section) return
                setActiveKey(section.key)
                scrollToSongSection(cleanRef.current, cleaned, section)
              }}
            />
          </div>
          <p className="text-xs text-muted">Remove espaços no fim das linhas e quebras repetidas, sem mexer na letra.</p>
        </Card>
           : <Card className="p-4 space-y-3"><p className="text-sm text-muted">Escolha um tom no Gerador de Harmonia para ver progressões sugeridas. Você também pode usar o Dicionário de acordes.</p><div className="flex flex-wrap gap-2"><Link className="btn-secondary" to="/harmony">Abrir gerador</Link><Link className="btn-secondary" to="/chords">Dicionário de acordes</Link></div></Card>}
     <ImportLinkDialog open={linkOpen} onClose={() => setLinkOpen(false)} />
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

function ImportStep({ number, icon, title, hint, children }: { number: string; icon: ReactNode; title: string; hint: string; children: ReactNode }) {
  return <section className="flex flex-col rounded-2xl border border-border bg-surface p-4 sm:p-5">
    <div className="mb-4 flex items-start gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent ring-1 ring-accent/20">{icon}</span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Passo {number}</p>
        <h2 className="text-sm font-bold text-text sm:text-base">{title}</h2>
        <p className="mt-0.5 text-xs text-muted">{hint}</p>
      </div>
    </div>
    <div className="flex flex-1 flex-col">{children}</div>
  </section>
}

export function Importer() {
  const db = useDb()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [key, setKey] = useState('C')
  const [sheet, setSheet] = useState('')
  const [linkOpen, setLinkOpen] = useState(false)
  const found = useMemo(() => searchCatalog(db.songs, query, 10), [db.songs, query])
  function add() {
    const song = parsePastedSong(title, artist, sheet, key)
    if (!song) { toast('error', 'Preencha o título e a cifra.'); return }
    if (db.songs.some((s) => s.title.toLowerCase() === song.title.toLowerCase() && s.artist.toLowerCase() === song.artist.toLowerCase())) {
      toast('error', 'Essa música já está no acervo.'); return
    }
    if (!store.addSong(song)) { toast('error', 'Não foi possível salvar a cifra.'); return }
    toast('success', `“${song.title}” adicionada ao acervo local.`)
    setTitle(''); setArtist(''); setSheet('')
  }
  return <>
    <PageTitle title="Importar cifras para o acervo" subtitle="Busque no acervo, importe por link ou cole uma cifra nova. Nada é salvo antes de confirmar." />
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full bg-accent/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-40 w-40 rounded-full bg-emerald-500/5 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-accent ring-1 ring-accent/20"><Sparkles size={12} /> Acervo local</span>
            <h2 className="mt-3 text-xl font-extrabold tracking-tight text-text sm:text-2xl">Traga suas cifras para cá</h2>
            <p className="mt-1 text-sm text-muted">Importe de um site, cole um texto ou encontre o que já está salvo. Tudo fica neste dispositivo.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] text-muted">{db.songs.length} cifras no acervo</span>
              <span className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] text-muted">Sem salvar antes de confirmar</span>
            </div>
          </div>
          <Button variant="primary" size="lg" onClick={() => setLinkOpen(true)}><Link2 size={16} /> Importar pelo link</Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ImportStep number="1" icon={<Link2 size={16} />} title="Importar pelo link" hint="Cifra Club · Cifras.com.br · Banana Cifras">
          <div className="flex flex-wrap gap-1.5">
            {['Cifra Club', 'Cifras.com.br', 'Banana Cifras'].map((site) => <span key={site} className="rounded-full border border-border bg-surface-2 px-2 py-1 text-[10px] font-medium text-muted">{site}</span>)}
          </div>
          <p className="mt-3 flex-1 text-xs leading-relaxed text-muted">Cole a URL da música para buscar título, artista, tom, acordes, letra e vídeo. Confira tudo antes de salvar.</p>
          <Button variant="primary" className="mt-4 w-full" onClick={() => setLinkOpen(true)}><Link2 size={15} /> Abrir importador</Button>
        </ImportStep>

        <ImportStep number="2" icon={<Upload size={16} />} title="Colar nova cifra" hint="Quando o site bloquear a busca automática">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Título" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome da música" />
            <Field label="Artista" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Intérprete ou compositor" />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Select label="Tom" value={key} onChange={(e) => setKey(e.target.value)}>{KEYS.map((k, i) => <option key={`${k}-${i}`} value={k}>{k}</option>)}</Select>
            <div className="flex items-end"><span className="pb-2 text-[11px] text-muted">A cifra é salva como rascunho pronto para editar.</span></div>
          </div>
          <Textarea label="Cifra" rows={8} value={sheet} onChange={(e) => setSheet(e.target.value)} placeholder={'[Verso]\n  C     G     Am    F\n  Letra da música'} className="mt-3 !min-h-[180px] whitespace-pre font-mono" />
          <Button variant="primary" className="mt-3" onClick={add}><Upload size={15} /> Adicionar ao acervo</Button>
        </ImportStep>

        <ImportStep number="3" icon={<Search size={16} />} title="Buscar no acervo" hint="Evite duplicar cifras que já estão aqui">
          <Field value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar no acervo (título, artista ou trecho)" aria-label="Buscar no acervo" />
          <div className="mt-3 max-h-[360px] space-y-1.5 overflow-y-auto pr-1 scrollbar">
            {found.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-surface-2/40 px-3 py-6 text-center text-xs text-muted">
              {query.trim() ? 'Nenhuma cifra encontrada para esta busca.' : 'Digite para encontrar cifras já salvas.'}
            </div> : found.map((s) => <Link key={s.id} to={`/song?id=${s.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/40 px-3 py-2 text-sm transition-colors hover:border-accent/40 hover:bg-surface-2 hover:text-accent">
              <span className="truncate font-medium">{s.title}</span>
              <span className="shrink-0 text-xs text-muted">{s.artist || 'Sem artista'}</span>
            </Link>)}
          </div>
          <p className="mt-3 text-[11px] text-muted">{found.length} resultado(s) · clique para abrir a cifra</p>
        </ImportStep>
      </div>
    </div>
    <ImportLinkDialog open={linkOpen} onClose={() => setLinkOpen(false)} />
  </>
}

export function Transcriber() {
  const [name, setName] = useState('')
  const [bpm, setBpm] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState('')
  const [rate, setRate] = useState(1)
  async function pick(file?: File) {
    if (!file) return
    setName(file.name); setBpm(null); setError(''); setUrl(URL.createObjectURL(file)); setBusy(true)
    try { setBpm(await detectBpmFromFile(file)) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <div><PageTitle title="Transcritor Musical" subtitle="Descubra o BPM de um áudio no seu dispositivo e ouça em velocidade reduzida." actions={<span className="chip !border-accent !text-accent">Local</span>} />
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="flex min-h-60 flex-col items-center justify-center gap-2 border-2 border-dashed border-border-input p-6 text-center">
        <Upload size={32} className="text-muted" /><p className="font-medium">Escolha um arquivo de áudio</p><p className="text-xs text-muted">MP3, WAV, OGG, M4A ou FLAC · até 25 MB · processado só aqui</p>
        <label className="btn-secondary mt-2 cursor-pointer">Escolher arquivo<input type="file" accept="audio/*" aria-label="Escolher áudio" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} /></label>
        {name && <p className="mt-2 max-w-full truncate text-xs text-muted">{name}</p>}
      </Card>
      <Card className="p-5">
        <h2 className="text-lg font-semibold">Resultado</h2>
        <p className="mt-2 text-sm text-muted">{busy ? 'Analisando o áudio…' : bpm ? `BPM estimado: ${bpm}` : error ? error : 'Selecione um áudio para começar.'}</p>
        {url && <audio className="mt-3 w-full" controls src={url} onLoadedMetadata={(e) => { e.currentTarget.playbackRate = rate }} />}
        <p className="mt-3 text-sm">Velocidade</p>
        <div className="mt-2 flex flex-wrap gap-2">{['0.25', '0.5', '1', '1.5', '2'].map((s) => <button key={s} className={`chip ${rate === Number(s) ? '!border-accent !text-accent' : ''}`} onClick={() => {
          setRate(Number(s)); const audio = document.querySelector('audio'); if (audio) audio.playbackRate = Number(s)
        }}>{s}×</button>)}</div>
        <p className="mt-3 text-xs text-muted">O áudio não sai do dispositivo. A transcrição de acordes ainda é manual: use o editor de cifras com o BPM encontrado.</p>
      </Card>
    </div>
  </div>
}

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
