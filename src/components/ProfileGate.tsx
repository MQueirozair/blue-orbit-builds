import { useState, type ChangeEvent } from 'react'
import { Camera, Check, Cloud, ShieldCheck } from 'lucide-react'
import { store, useDb } from '../lib/store'
import { getSession } from '../lib/auth'
import { missingProfileFields } from '../lib/profile'
import { maskPhone, resizePhoto } from '../lib/photo'
import { persistProfileOnline } from '../lib/profileOnline'
import type { UserProfile } from '../lib/types'
import { Button, Field, Textarea } from './ui'

type Errors = { name?: string; birthDate?: string; phone?: string }

/** Portão de login: aparece na home até o perfil obrigatório ser salvo uma vez. */
export default function ProfileGate() {
  const db = useDb()
  const user = db.user
  const session = getSession()
  const [formOpen, setFormOpen] = useState(false)
  const [profile, setProfile] = useState<UserProfile>(() => ({ ...user }))
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')

  if (user.profileCompletedAt && missingProfileFields(user).length === 0) return null

  const photo = user.photo || (!user.photoRemoved ? session?.picture || '' : '')
  const initials = (user.name || '?').trim().slice(0, 2).toUpperCase()

  function set<K extends keyof UserProfile>(key: K, value: UserProfile[K]) {
    setProfile((p) => ({ ...p, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setStatus('Escolha um arquivo de imagem.'); return }
    if (file.size > 8 * 1024 * 1024) { setStatus('A imagem deve ter até 8 MB.'); return }
    try {
      set('photo', await resizePhoto(file))
      set('photoRemoved', false)
      setStatus('Foto pronta para salvar.')
    } catch {
      setStatus('Não foi possível ler essa imagem.')
    }
  }

  async function save() {
    const nextErrors: Errors = {
      name: profile.name?.trim() ? undefined : 'Campo obrigatório',
      birthDate: profile.birthDate ? undefined : 'Campo obrigatório',
      phone: profile.phone?.trim() ? undefined : 'Campo obrigatório',
    }
    setErrors(nextErrors)
    if (nextErrors.name || nextErrors.birthDate || nextErrors.phone) {
      setStatus('Preencha os campos obrigatórios.')
      return
    }
    setSaving(true)
    store.updateUser({ ...profile, profileCompletedAt: new Date().toISOString() })
    const online = await persistProfileOnline()
    setStatus(online.message)
    setSaving(false)
  }

  const avatar = <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-400/15 text-2xl font-extrabold text-emerald-300 ring-4 ring-emerald-400/20 sm:h-28 sm:w-28">
    {photo ? <img src={photo} alt="Foto de perfil" className="h-full w-full object-cover" /> : initials}
  </div>

  return <div role="dialog" aria-modal="true" aria-labelledby="profile-gate-title"
    className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/90 p-4 backdrop-blur-md">
    <div data-gate-card className="my-auto w-full max-w-3xl rounded-3xl border border-emerald-400/25 bg-[#0B0E14] p-6 shadow-[0_30px_100px_-20px_rgba(0,0,0,.95)] sm:p-10">
      {!formOpen ? <div className="flex flex-col items-center text-center">
        {avatar}
        <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
          <ShieldCheck size={13} /> Ação necessária
        </span>
        <h2 id="profile-gate-title" className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
          Complete seus dados antes de continuar
        </h2>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
          Precisamos da sua foto, nome, data de nascimento e telefone para salvar seus dados pessoais na nuvem e manter sua conta segura.
        </p>
        <button type="button" aria-label="Ver minha foto e preencher meus dados" onClick={() => setFormOpen(true)}
          className="mt-7 flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-emerald-400 px-6 py-4 text-base font-extrabold text-black shadow-lg shadow-emerald-950/50 transition-all hover:bg-emerald-300 active:scale-[.99] sm:text-lg">
          <Camera size={22} /> Clique aqui para ver sua foto e preencher seus dados
        </button>
        <p className="mt-4 flex items-center gap-1.5 text-xs text-zinc-500"><Cloud size={13} /> Depois de salvar, este aviso nunca mais aparece.</p>
      </div> : <div>
        <div className="mb-6 flex items-center gap-4">
          <label aria-label="Trocar foto no cadastro" title="Trocar foto" className="relative cursor-pointer">
            {avatar}
            <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-400 text-black shadow-lg"><Camera size={15} /></span>
            <input type="file" accept="image/*" aria-label="Escolher foto de perfil" className="sr-only" onChange={pickPhoto} />
          </label>
          <div>
            <h2 id="profile-gate-title" className="text-2xl font-extrabold text-white">Seus dados pessoais</h2>
            <p className="text-xs text-zinc-400">Salvos neste dispositivo e enviados para a nuvem.</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome completo *" data-field="gate-name" required error={errors.name} value={profile.name || ''} onChange={(e) => set('name', e.target.value)} />
          <Field label="Data de nascimento *" data-field="gate-birthDate" type="date" required error={errors.birthDate} value={profile.birthDate || ''} onChange={(e) => set('birthDate', e.target.value)} />
          <Field label="Telefone / WhatsApp *" data-field="gate-phone" type="tel" inputMode="tel" required error={errors.phone} value={profile.phone || ''} onChange={(e) => set('phone', maskPhone(e.target.value))} placeholder="(00) 00000-0000" />
          <Field label="E-mail" value={profile.email || ''} disabled />
          <Field label="Nome" value={profile.givenName || ''} onChange={(e) => set('givenName', e.target.value)} />
          <Field label="Sobrenome" value={profile.familyName || ''} onChange={(e) => set('familyName', e.target.value)} />
          <Field label="Idioma" value={profile.locale || ''} onChange={(e) => set('locale', e.target.value)} />
          <Field label="Cidade" value={profile.city || ''} onChange={(e) => set('city', e.target.value)} />
          <Field label="Igreja" value={profile.church || ''} onChange={(e) => set('church', e.target.value)} />
          <Field label="Instrumento" value={profile.instrument || ''} onChange={(e) => set('instrument', e.target.value)} />
          <Field label="Ocupação" value={profile.occupation || ''} onChange={(e) => set('occupation', e.target.value)} />
          <Field label="Experiência musical" value={profile.experience || ''} onChange={(e) => set('experience', e.target.value)} />
        </div>
        <div className="mt-3"><Textarea label="Biografia" rows={2} value={profile.bio || ''} onChange={(e) => set('bio', e.target.value)} placeholder="Conte um pouco sobre você" /></div>

        {status && <p role="status" data-field="gate-status" className={`mt-4 rounded-lg border px-3 py-2 text-xs ${status.startsWith('Preencha') ? 'border-amber-400/30 bg-amber-400/10 text-amber-300' : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'}`}>{status}</p>}

        <Button variant="primary" size="lg" disabled={saving} aria-label="Salvar e concluir" onClick={() => void save()}
          className="mt-5 flex w-full items-center justify-center gap-2">
          <Check size={18} /> {saving ? 'Salvando...' : 'Salvar e concluir'}
        </Button>
      </div>}
    </div>
  </div>
}
