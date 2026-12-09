import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, Link2, PencilLine, Search, Video } from 'lucide-react'
import { Button, Field, Modal, Textarea } from './ui'
import { store, useDb } from '../lib/store'
import {
  fetchImportedPage, parseImportedPage, prepareChordText, validateImportUrl,
  videosFromHtml, youtubeUrl, type PreparedChord, type VideoRef,
} from '../lib/importLink'

type Props = { open: boolean; onClose: () => void }

const INITIAL_STATUS = 'Nada é salvo antes de confirmar.'
const VIDEO_HINT = 'Se houver referência acessível, o link será mostrado para conferir. Não verificamos a disponibilidade nem se é a gravação correta.'

export default function ImportLinkDialog({ open, onClose }: Props) {
  const db = useDb()
  const navigate = useNavigate()
  const [link, setLink] = useState('')
  const [paste, setPaste] = useState('')
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [key, setKey] = useState('')
  const [capo, setCapo] = useState('')
  const [captureVideo, setCaptureVideo] = useState(true)
  const [youtube, setYoutube] = useState('')
  const [candidates, setCandidates] = useState<VideoRef[]>([])
  const [preview, setPreview] = useState('')
  const [source, setSource] = useState('')
  const [status, setStatus] = useState(INITIAL_STATUS)
  const [busy, setBusy] = useState(false)

  function fill(result: PreparedChord, sourceUrl = '') {
    setPreview(result.texto)
    setTitle(result.formato.titulo ?? '')
    setArtist(result.formato.artista ?? '')
    setKey(result.formato.tom ?? '')
    setCapo(result.formato.capo === undefined ? '' : String(result.formato.capo))
    const found = [...(result.formato.videos ?? [])]
    if (result.formato.youtube) {
      const normalized = youtubeUrl(result.formato.youtube)
      if (normalized && !found.some((video) => youtubeUrl(video.url) === normalized)) {
        found.push({ url: normalized, origin: 'Dados da cifra' })
      }
    }
    setCandidates(found)
    if (captureVideo && found.length === 1) setYoutube(found[0].url)
    setSource(sourceUrl)
    setStatus('Prévia pronta. Confira título, artista, tom e texto. Nada foi salvo.')
  }

  async function search() {
    if (busy) return
    setBusy(true)
    setPreview('')
    setSource('')
    setStatus('Consultando o site… (limite de 18 segundos)')
    try {
      const url = validateImportUrl(link).href
      const page = await fetchImportedPage(url)
      fill(parseImportedPage(page.html, page.url), page.url)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setStatus(`${message} Alternativa: copie a cifra no navegador e use “Preparar colagem”.`)
    } finally { setBusy(false) }
  }

  function preparePaste() {
    const result = prepareChordText(paste, true)
    fill(result, '')
    const urls = paste.match(/https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/[^\s<>"']+/g) ?? []
    const pasted = urls.map((url) => ({ url, origin: 'Link no texto colado' })).filter((video) => youtubeUrl(video.url))
    if (pasted.length) {
      setCandidates((current) => [...current, ...pasted.filter((item) => !current.some((v) => youtubeUrl(v.url) === youtubeUrl(item.url)))])
      if (captureVideo && !youtube) setYoutube(pasted[0].url)
    }
  }

  function updateLinkText(value: string) {
    setLink(value)
    setStatus('Link alterado: consulte novamente ou prepare a colagem.')
    setPreview('')
  }

  function save(openEditor = false) {
    const content = preview.trim()
    const cleanTitle = title.trim()
    if (!cleanTitle || !content) { setStatus('Preencha o título e confira o texto antes de salvar.'); return }
    if (key.trim() && !/^[A-G][#b]?m?$/.test(key.trim())) { setStatus('Tom inválido. Exemplos: C, F#, Bb, Am, C#m.'); return }
    if (capo && (!/^\d+$/.test(capo) || Number(capo) > 24)) { setStatus('Capotraste deve ser um inteiro de 0 a 24.'); return }
    const video = youtubeUrl(youtube)
    if (youtube.trim() && !video) { setStatus('Link de vídeo inválido. Use um vídeo do YouTube ou remova o link para salvar sem vídeo.'); return }
    const norm = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    const duplicate = db.songs.some((song) => norm(song.title) === norm(cleanTitle) && norm(song.artist) === norm(artist))
    if (duplicate && !window.confirm('Já existe cifra com esse título e artista. Criar outra sem alterar a existente?')) return
    const song = store.addSong({
      title: cleanTitle, artist: artist.trim(), key: key.trim() || 'C', genre: '', type: 'normal', status: 'ready',
      timeSignature: '4/4', content: preview, capo: capo ? Number(capo) : undefined,
      youtubeUrl: captureVideo ? video || undefined : undefined, sourceUrl: source || undefined,
      importedAt: new Date().toISOString(),
    })
    if (!song) { setStatus('Não foi possível salvar a cifra.'); return }
    if (openEditor) navigate(`/newsong?id=${song.id}`)
    onClose()
  }

  const videoId = youtubeUrl(youtube) ? new URL(youtubeUrl(youtube)).searchParams.get('v') : null
  const videoStatus = candidates.length === 0 ? VIDEO_HINT
    : candidates.length === 1 ? 'Referência do YouTube encontrada. Abra e confira antes de salvar; disponibilidade e correspondência musical não verificadas.'
      : `Foram encontrados ${candidates.length} vídeos. Escolha um e confira antes de salvar; nenhum é escolhido automaticamente.`

  return <Modal open={open} onClose={onClose} title="Importar pelo link">
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-bold">Importar cifra da internet</h3>
        <p className="mt-1 text-sm text-muted">Cifra Club · Cifras.com.br · Banana Cifras. Importe apenas conteúdo que você tenha direito de usar.</p>
      </div>

      <div className="space-y-2">
        <Field label="Link da música" type="url" value={link} onChange={(e) => updateLinkText(e.target.value)} placeholder="https://…" aria-label="Link da música" />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void search()} disabled={busy || !link.trim()}><Search size={15} /> {busy ? 'Buscando…' : 'Buscar cifra'}</Button>
          <Button onClick={() => { try { window.open(validateImportUrl(link).href, '_blank', 'noopener,noreferrer') } catch (error) { setStatus((error as Error).message) } }}><ExternalLink size={15} /> Abrir no navegador</Button>
        </div>
        <p role="status" aria-live="polite" className="text-sm text-muted">{status}</p>
      </div>

      <div className="space-y-2 border-t border-border pt-4">
        <h4 className="font-semibold">Alternativa: copiar e colar</h4>
        <p className="text-sm text-muted">Se houver bloqueio, copie o bloco de acordes e letra no site e cole abaixo. Não é necessário desativar nenhuma proteção.</p>
        <Textarea value={paste} onChange={(e) => { setPaste(e.target.value); setPreview(''); setStatus('Texto alterado: clique em Preparar colagem para atualizar a prévia.') }} placeholder="Cole a cifra aqui…" rows={5} className="!min-h-[120px] whitespace-pre font-mono" aria-label="Cole a cifra aqui" />
        <Button onClick={preparePaste} disabled={!paste.trim()}>Preparar colagem</Button>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Confira antes de salvar</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Field label="Artista" value={artist} onChange={(e) => setArtist(e.target.value)} />
          <Field label="Tom (deixe vazio se não informado)" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Ex.: A, F#, C#m" />
          <Field label="Capotraste (opcional)" type="number" min={0} max={24} value={capo} onChange={(e) => setCapo(e.target.value)} />
        </div>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <h4 className="font-semibold">Vídeo do YouTube (opcional)</h4>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={captureVideo} onChange={(e) => setCaptureVideo(e.target.checked)} aria-label="Capturar vídeo do YouTube da página" />
          Capturar vídeo do YouTube da página
        </label>
        <p role="status" className="text-sm text-muted">{videoStatus}</p>
        {captureVideo && candidates.length > 1 && <select className="field" aria-label="Vídeos encontrados na página" value="" onChange={(e) => setYoutube(e.target.value)}>
          <option value="">Escolha um vídeo para conferir…</option>
          {candidates.map((video, i) => <option key={`${video.url}-${i}`} value={video.url}>{video.origin} · {video.url}</option>)}
        </select>}
        <Field label="Link do vídeo — confira ou cole manualmente" type="url" value={youtube} onChange={(e) => setYoutube(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
        {videoId && <figure className="space-y-2">
          <img src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`} alt="Miniatura do vídeo do YouTube" className="w-full max-w-xs rounded-sm border border-border" />
          <figcaption className="text-xs text-muted">A miniatura não confirma a disponibilidade nem se este é o vídeo correto.</figcaption>
        </figure>}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => { const url = youtubeUrl(youtube); if (url) window.open(url, '_blank', 'noopener,noreferrer') }}><Video size={15} /> Abrir vídeo para conferir</Button>
          <Button onClick={() => setYoutube('')}>Remover vídeo</Button>
        </div>
      </div>

      <div className="space-y-2 border-t border-border pt-4">
        <Textarea label="Prévia editável — letra e acordes" value={preview} onChange={(e) => setPreview(e.target.value)} rows={12}
          className="!min-h-[240px] whitespace-pre font-mono" wrap="off" placeholder="A cifra aparecerá aqui para conferência…" aria-label="Prévia editável — letra e acordes" />
      </div>

      <div className="sticky bottom-0 -mx-4 -mb-4 mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 py-3">
        <span className="text-[11px] text-muted">Nada é salvo antes de confirmar.</span>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" disabled={!preview.trim()} onClick={() => save(true)} title="Salva a cifra e abre o editor para revisar e salvar">
            <PencilLine size={15} /> Enviar para o editor
          </Button>
          <Button variant="primary" disabled={!preview.trim()} onClick={() => save(false)}>Salvar como NOVA cifra</Button>
        </div>
      </div>
    </div>
  </Modal>
}
