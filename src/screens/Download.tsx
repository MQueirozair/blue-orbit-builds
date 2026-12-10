import { useEffect, useState, type ElementType } from 'react'
import { Apple, Check, Download as DownloadIcon, Monitor, Smartphone, TabletSmartphone } from 'lucide-react'
import { Card, PageTitle } from '../components/ui'

type PlatformId = 'windows' | 'mac' | 'iphone' | 'android'
type ManifestFile = { url: string; label?: string; size?: number; mirror?: string }
type Manifest = { updatedAt?: string; files?: Partial<Record<PlatformId, ManifestFile>> }

type Platform = {
  id: PlatformId
  name: string
  icon: ElementType
  file: string
  color: string
  summary: string
  steps: string[]
  command: string
  requirement: string
}

export const PLATFORMS: Platform[] = [
  {
    id: 'windows',
    name: 'Windows',
    icon: Monitor,
    file: 'MRQ-Cifras-Setup-0.1.0.exe',
    color: 'bg-sky-500/15 text-sky-300 ring-sky-500/25',
    summary: 'Instalador NSIS para Windows 10 e 11. Abre como aplicativo, com banco SQLite no perfil do usuário.',
    steps: ['Baixe o arquivo .exe', 'Execute e confirme o aviso do Windows Defender (app sem assinatura digital)', 'Conclua a instalação e abra MRQ Cifras no menu Iniciar'],
    command: 'npm run dist:win',
    requirement: 'Windows + electron-builder (já no projeto).',
  },
  {
    id: 'mac',
    name: 'macOS',
    icon: Apple,
    file: 'MRQ Cifras-0.1.0-arm64.dmg',
    color: 'bg-zinc-500/15 text-zinc-200 ring-white/15',
    summary: 'Imagem .dmg para macOS (Apple Silicon e Intel). Abre como aplicativo, com o acervo guardado no seu Mac.',
    steps: ['Baixe o .dmg do seu Mac (Apple Silicon ou Intel)', 'Abra o .dmg e arraste MRQ Cifras para Aplicativos', 'Na primeira abertura, clique com o botão direito no app e escolha Abrir (app sem assinatura da Apple)'],
    command: 'npm run dist:mac',
    requirement: 'macOS 11 ou superior. Builds gerados pelo GitHub Actions (macOS arm64 e x64).',
  },
  {
    id: 'iphone',
    name: 'iPhone / iPad',
    icon: Smartphone,
    file: 'MRQ-Cifras-unsigned.ipa',
    color: 'bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-500/25',
    summary: 'App iOS via Capacitor. Use o arquivo .ipa sem assinatura com uma ferramenta de instalação, ou adicione à tela inicial pelo Safari.',
    steps: ['Baixe o .ipa no computador', 'Instale com Sideloadly, AltStore ou similar usando o seu Apple ID', 'Confie no desenvolvedor em Ajustes → Geral → VPN e Gerenciamento de Dispositivo e abra o app'],
    command: 'npm run build && npx cap sync ios && npm run cap:ios',
    requirement: 'iPhone ou iPad com iOS 15 ou superior. O .ipa não é assinado; a instalação exige o seu Apple ID.',
  },
  {
    id: 'android',
    name: 'Android',
    icon: TabletSmartphone,
    file: 'app-debug.apk',
    color: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25',
    summary: 'APK via Capacitor. Instale direto no aparelho ou adicione à tela inicial pelo Chrome.',
    steps: ['Instale o Android SDK e defina ANDROID_HOME', 'Rode o comando abaixo', 'Copie android/app/build/outputs/apk/debug/app-debug.apk para o celular'],
    command: 'npm run build && npx cap sync android && npm run cap:android',
    requirement: 'Android SDK (plataforma 35) + JDK 17 ou superior.',
  },
]

function detectPlatform(): PlatformId | null {
  if (typeof navigator === 'undefined') return null
  const ua = navigator.userAgent
  if (/Windows/i.test(ua)) return 'windows'
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iphone'
  if (/Android/i.test(ua)) return 'android'
  if (/Macintosh|Mac OS X/i.test(ua)) return 'mac'
  return null
}

function formatSize(bytes?: number) {
  if (!bytes) return ''
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}

export function RecommendedPlatformActions({ platform, file }: { platform: Platform; file?: ManifestFile }) {
  const mirror = file?.url && file?.mirror
    ? <a href={file.mirror} download={platform.file} target="_blank" rel="noreferrer"
        className="text-xs font-semibold text-accent hover:underline">Baixar versão Apple Silicon</a>
    : null
  if (file?.url || file?.mirror) {
    const href = file.url || file.mirror
    return <div className="flex flex-col items-start gap-2">
      <a href={href} download={file.label || platform.file} target="_blank" rel="noreferrer"
        className="btn-primary inline-flex items-center justify-center gap-2 whitespace-nowrap"><DownloadIcon size={16} /> Baixar agora</a>
      {mirror}
    </div>
  }

  return <div className="w-full sm:max-w-xs">
    <span className="text-xs font-semibold text-amber-300">Instalador ainda não publicado</span>
    <details className="group mt-2">
      <summary className="cursor-pointer list-none text-sm font-semibold text-accent hover:underline">Ver como instalar ▾</summary>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-muted">
        {platform.steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <p className="mt-3 text-[11px] text-muted">{platform.requirement}</p>
    </details>
  </div>
}

export default function Download() {
  const [manifest, setManifest] = useState<Manifest>({ files: {} })
  const [recommended] = useState<PlatformId | null>(() => detectPlatform())

  useEffect(() => {
    let alive = true
    fetch('/downloads/manifest.json')
      .then((res) => (res.ok ? res.json() as Promise<Manifest> : Promise.reject()))
      .then((data) => { if (alive) setManifest(data) })
      .catch(() => { if (alive) setManifest({ files: {} }) })
    return () => { alive = false }
  }, [])

  const recommendedPlatform = PLATFORMS.find((platform) => platform.id === recommended)
  const otherPlatforms = PLATFORMS.filter((platform) => platform.id !== recommended)

  return <div className="mx-auto max-w-6xl px-4 pb-28">
    <PageTitle title="Baixe o MRQ Cifras" subtitle="Escolha onde você toca e instale sem complicação."
      actions={<span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">Gratuito e sem anúncios</span>} />

    <Card className={`relative mb-5 overflow-hidden p-5 sm:p-6 ${recommendedPlatform ? 'border-accent/40' : ''}`}>
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">Instale onde você toca</p>
          <h2 className="mt-2 text-xl font-bold sm:text-2xl">Suas cifras, do seu jeito, em qualquer tela.</h2>
          <p className="mt-2 text-sm text-muted">O acervo fica no seu dispositivo e sincroniza com o Supabase quando você conecta a conta.</p>
        </div>
        <div className="rounded-xl border border-border bg-bg/50 px-4 py-3 text-xs text-muted">
          {manifest.updatedAt ? <>Atualizado em <span className="font-semibold text-text">{manifest.updatedAt}</span></> : 'Instalação simples pelo navegador'}
        </div>
      </div>
      {recommendedPlatform && (() => {
        const Icon = recommendedPlatform.icon
        const file = manifest.files?.[recommendedPlatform.id]
        return <div className="relative mt-6 rounded-2xl border border-accent/25 bg-accent/[0.06] p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${recommendedPlatform.color}`}><Icon size={24} /></div>
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-accent"><Check size={12} /> Recomendado para você</span>
                <h3 className="text-xl font-bold">{recommendedPlatform.name}</h3>
                <p className="text-xs text-muted">{recommendedPlatform.summary}</p>
              </div>
            </div>
            <RecommendedPlatformActions platform={recommendedPlatform} file={file} />
          </div>
        </div>
      })()}
    </Card>

    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {otherPlatforms.map((platform) => {
        const Icon = platform.icon
        const file = manifest.files?.[platform.id]
        return <Card key={platform.id} className="flex flex-col p-4">
          <div className="flex items-start justify-between gap-2">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${platform.color}`}><Icon size={22} /></div>
          </div>
          <h3 className="mt-3 text-lg font-bold">{platform.name}</h3>
          <p className="mt-1 min-h-[60px] text-xs leading-relaxed text-muted">{platform.summary}</p>
          <div className="my-3 border-t border-border" />
          {file?.url ? <>
            <span className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-emerald-300"><Check size={14} /> Pronto para baixar {formatSize(file.size)}</span>
            <a href={file.url} download={file.label || platform.file} target="_blank" rel="noreferrer"
              className="btn-primary inline-flex items-center justify-center gap-2"><DownloadIcon size={16} /> Baixar {file.label || platform.file}</a>
            {file.mirror ? <a href={file.mirror} download={platform.file} target="_blank" rel="noreferrer"
              className="mt-2 text-center text-xs font-semibold text-accent hover:underline">Versão Apple Silicon (arm64)</a> : null}
          </> : file?.mirror ? <>
            <span className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-emerald-300"><Check size={14} /> Espelho disponível</span>
            <a href={file.mirror} download={file.label || platform.file} target="_blank" rel="noreferrer"
              className="btn-secondary inline-flex items-center justify-center gap-2"><DownloadIcon size={16} /> Baixar do espelho</a>
          </> : <>
            <span className="mb-2 text-xs font-semibold text-amber-300">{file ? `Gerado neste dispositivo (${formatSize(file.size)}) — não publicado` : 'Instalador ainda não publicado'}</span>
            <details className="group">
              <summary className="cursor-pointer list-none text-sm font-semibold text-accent hover:underline">Ver como instalar ▾</summary>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-muted">
                {platform.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <p className="mt-3 text-[11px] text-muted">{platform.requirement}</p>
            </details>
          </>}
        </Card>
      })}
    </div>

    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <h3 className="text-lg font-bold">No celular, sem loja de aplicativos</h3>
        <p className="mt-1 text-sm text-muted">Abra <a className="link" href="https://mrq-cifras.pages.dev" target="_blank" rel="noreferrer">mrq-cifras.pages.dev</a> no navegador do aparelho e use o menu de compartilhamento.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-bg/40 p-3">
            <p className="flex items-center gap-2 text-sm font-bold"><Apple size={16} /> iPhone / iPad</p>
            <p className="mt-1 text-xs text-muted">No Safari: toque em Compartilhar → “Adicionar à Tela de Início”.</p>
          </div>
          <div className="rounded-xl border border-border bg-bg/40 p-3">
            <p className="flex items-center gap-2 text-sm font-bold"><TabletSmartphone size={16} /> Android</p>
            <p className="mt-1 text-xs text-muted">No Chrome: menu ⋮ → “Instalar aplicativo” ou “Adicionar à tela inicial”.</p>
          </div>
        </div>
      </Card>
    </div>

    <p className="mt-5 text-center text-xs text-muted">Os dados continuam no seu dispositivo. Nenhuma conta é necessária para usar o acervo local.</p>
  </div>
}
