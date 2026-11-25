import { useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Activity, CircleAlert, Save } from 'lucide-react'
import { useDb, store } from '../lib/store'
import { detectBpmFromFile } from '../lib/bpm'
import { KEYS } from '../lib/chords'
import type { Song, SongStatus } from '../lib/types'
import SongEditor from '../components/SongEditor'
import { Button, Card, Field, PageTitle, Select, useToast } from '../components/ui'

const EXAMPLE = '[Verso 1]\n  C        G        Am      F\n  Escreva aqui a primeira linha da letra\n\n[Refrão]\n  F      C      G      C\n  E aqui o refrão da sua música'

export default function NewSong() {
  const db = useDb()
  const nav = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const editId = params.get('id')
  const existing = useMemo(() => db.songs.find((s) => s.id === editId), [db.songs, editId])

  const [title, setTitle] = useState(existing?.title || '')
  const [artist, setArtist] = useState(existing?.artist || '')
  const [key, setKey] = useState(existing?.key || 'C')
  const [genre, setGenre] = useState(existing?.genre || 'Louvor')
  const [type, setType] = useState<'normal' | 'medley'>(existing?.type || 'normal')
  const [bpm, setBpm] = useState(String(existing?.bpm || ''))
  const [status, setStatus] = useState<SongStatus>(existing?.status || 'ready')
  const [timeSignature, setTimeSignature] = useState(existing?.timeSignature || '4/4')
  const audioRef = useRef<HTMLInputElement>(null)
  const [youtubeUrl, setYoutubeUrl] = useState(existing?.youtubeUrl || '')
  const [content, setContent] = useState(existing?.content || '')

  const duplicate = title.trim() && db.songs.some((s) => s.id !== editId && s.title.trim().toLowerCase() === title.trim().toLowerCase())
  const invalidUrl = !!youtubeUrl && !/^https?:\/\//i.test(youtubeUrl)
  const canSave = !!title.trim() && !!content.trim() && !duplicate && !invalidUrl

  function save() {
    if (!canSave) return
    const data = { title: title.trim(), artist: artist.trim(), key, genre, type, status, bpm: bpm ? Number(bpm) : undefined, timeSignature, youtubeUrl: youtubeUrl.trim() || undefined, content }
    let song: Song | null | undefined
    if (editId && existing) { store.updateSong(editId, data); song = existing }
    else song = store.addSong(data)
    if (!song) { toast('error', 'Não foi possível salvar: verifique o espaço no dispositivo.'); return }
    toast('success', editId ? 'Música atualizada.' : 'Música salva com sucesso.')
    nav(`/song?id=${song.id}`)
  }

  return <div>
    <PageTitle title={editId ? 'Editar música' : 'Nova música'} subtitle="Preencha os dados e cole sua cifra com os acordes acima da letra."
      actions={<Button variant="primary" disabled={!canSave} onClick={save}><Save size={15} /> {editId ? 'Salvar alterações' : 'Salvar música'}</Button>} />

    <Card className="mb-4 grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-4">
      <div className="md:col-span-2">
        <Field label="Título *" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome da música" error={duplicate ? 'Já existe uma música com este título.' : undefined} />
        {duplicate && <p className="mt-1 flex items-center gap-1 text-xs text-warning"><CircleAlert size={12} /> Titulo duplicado — escolha outro nome.</p>}
      </div>
      <Field label="Artista" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Intérprete ou compositor" />
      <Select label="Tom" value={key} onChange={(e) => setKey(e.target.value)}>{KEYS.map((k) => <option key={k}>{k}</option>)}</Select>
      <Field label="Gênero" value={genre} onChange={(e) => setGenre(e.target.value)} />
      <Select label="Tipo" value={type} onChange={(e) => setType(e.target.value as 'normal' | 'medley')}><option value="normal">Normal</option><option value="medley">Medley</option></Select>
      <Field label="BPM" type="number" min={20} max={400} value={bpm} onChange={(e) => setBpm(e.target.value)} placeholder="Ex.: 96"
        hint="Detecte a partir de um arquivo de áudio seu; ele não sai do dispositivo." />
      <div className="flex items-end gap-2">
        <Button variant="secondary" className="w-full" onClick={() => audioRef.current?.click()}><Activity size={14} /> Detectar BPM</Button>
        <input ref={audioRef} type="file" accept="audio/*" className="hidden" aria-label="Áudio para detectar BPM"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            try { setBpm(String(await detectBpmFromFile(file))); toast('success', 'BPM detectado no áudio.') }
            catch (err) { toast('error', `Não foi possível detectar: ${(err as Error).message}`) }
            e.target.value = ''
          }} />
      </div>
      <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as SongStatus)}>
        <option value="draft">Rascunho</option><option value="ready">Pronta</option><option value="archived">Arquivada</option>
      </Select>
      <Select label="Compasso" value={timeSignature} onChange={(e) => setTimeSignature(e.target.value)}>
        {['2/2', '2/4', '3/4', '4/4', '6/8', '12/8'].map((t) => <option key={t}>{t}</option>)}
      </Select>
      <div className="md:col-span-3">
        <Field label="Link do YouTube (opcional)" value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="https://..." error={invalidUrl ? 'Informe uma URL válida começando com http(s).' : undefined} />
      </div>
    </Card>

    <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-semibold">Cifra</h2>
      {!content && <Button size="sm" variant="ghost" onClick={() => setContent(EXAMPLE)}>Inserir exemplo</Button>}
    </div>
    <SongEditor value={content} onChange={setContent} />
  </div>
}
