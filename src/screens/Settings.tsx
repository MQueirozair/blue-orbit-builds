import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Download, RotateCcw, Save, Upload, Wifi } from 'lucide-react'
import { Button, Card, Field, PageTitle, Select, Switch, Tabs, useToast } from '../components/ui'
import { store, useDb } from '../lib/store'
import { parseSettings, resetSettings, saveSettings, useSettings, type AppSettings } from '../lib/settings'

type BoolKey = { [K in keyof AppSettings]: AppSettings[K] extends boolean ? K : never }[keyof AppSettings]
type StringKey = { [K in keyof AppSettings]: AppSettings[K] extends string ? K : never }[keyof AppSettings]
type NumberKey = { [K in keyof AppSettings]: AppSettings[K] extends number ? K : never }[keyof AppSettings]
type Choice = [value: string, label: string]

const TABS: { id: string; label: string }[] = [
  { id: 'appearance', label: 'Aparência' },
  { id: 'view', label: 'Visualização' },
  { id: 'features', label: 'Recursos' },
  { id: 'music', label: 'Música' },
  { id: 'scroll', label: 'Rolagem automática' },
  { id: 'offline', label: 'Offline' },
  { id: 'advanced', label: 'Avançado' },
  { id: 'stage', label: 'Palco & Pedal' },
]

const THEMES: Choice[] = [['dark', 'Escuro'], ['light', 'Claro'], ['auto', 'Automático (sistema)']]
const ACCENTS: Choice[] = [['purple', 'Roxo'], ['blue', 'Azul'], ['green', 'Verde'], ['orange', 'Laranja'], ['red', 'Vermelho'], ['pink', 'Rosa']]
const FONTS: Choice[] = [['system', 'Sistema'], ['serif', 'Serifada'], ['mono', 'Monoespaçada']]
const SPACING: Choice[] = [['compact', 'Compacto'], ['normal', 'Normal'], ['relaxed', 'Relaxado']]
const INSTRUMENTS: Choice[] = [['guitar', 'Violão / Guitarra'], ['keys', 'Teclado'], ['bass', 'Baixo']]
const TUNINGS: Choice[] = [['standard', 'Padrão'], ['half', 'Meio tom abaixo'], ['drop-d', 'Drop D']]
const DIAGRAMS: Choice[] = [['modern', 'Moderno'], ['classic', 'Clássico'], ['minimal', 'Enxuto']]
const PAPER: Choice[] = [['A4', 'A4'], ['Letter', 'Carta']]
const ORIENTATION: Choice[] = [['portrait', 'Retrato'], ['landscape', 'Paisagem']]
const FREQUENCY: Choice[] = [['daily', 'Diário'], ['weekly', 'Semanal'], ['monthly', 'Mensal']]

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-0">
    <div className="min-w-0 flex-1"><p className="text-sm font-medium">{label}</p>{hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}</div>
    {children}
  </div>
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="mb-4 p-4"><h2 className="mb-1 font-semibold">{title}</h2>{children}</Card>
}

export default function Settings() {
  const settings = useSettings()
  const db = useDb()
  const toast = useToast()
  const [draft, setDraft] = useState<AppSettings>(settings)
  const [tab, setTab] = useState(TABS[0].id)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => setDraft(settings), [settings])

  function toggle(key: BoolKey, label: string, hint?: string) {
    return <Row label={label} hint={hint}>
      <Switch checked={draft[key]} label={label} onChange={(value) => setDraft({ ...draft, [key]: value })} />
    </Row>
  }
  function choice(key: StringKey, label: string, options: Choice[], hint?: string) {
    return <Row label={label} hint={hint}>
      <div className="w-48 shrink-0"><Select aria-label={label} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </Select></div>
    </Row>
  }
  function number(key: NumberKey, label: string, min: number, max: number, hint?: string) {
    return <Row label={label} hint={hint}>
      <Field className="w-28 shrink-0" type="number" aria-label={label} min={min} max={max} value={draft[key]}
        onChange={(e) => { const value = Number(e.target.value); if (Number.isFinite(value)) setDraft({ ...draft, [key]: Math.min(max, Math.max(min, value)) }) }} />
    </Row>
  }
  function color(key: StringKey, label: string) {
    return <Row label={label}>
      <input className="h-9 w-20 shrink-0 cursor-pointer rounded-sm border border-border-input bg-bg" type="color" aria-label={label}
        value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
    </Row>
  }

  function save() {
    saveSettings(draft)
    toast('success', 'Preferências salvas neste dispositivo.')
  }
  function exportData() {
    try {
      const payload = { settings: draft, data: JSON.parse(store.exportJson()) }
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'mrq-cifras-config.json'
      link.click()
      URL.revokeObjectURL(url)
      toast('success', 'Configurações e dados exportados.')
    } catch {
      toast('error', 'Não foi possível exportar os dados.')
    }
  }
  async function importData(file?: File) {
    if (!file) return
    try {
      const text = await file.text()
      setDraft(parseSettings(text))
      saveSettings(parseSettings(text))
      const payload = JSON.parse(text) as { data?: unknown }
      if (payload.data) store.importJson(JSON.stringify(payload.data))
      toast('success', 'Configurações importadas.')
    } catch {
      toast('error', 'Arquivo inválido. Nada foi alterado.')
    }
  }
  function restore() {
    if (!window.confirm('Voltar todas as preferências aos valores originais?')) return
    resetSettings()
    toast('info', 'Preferências restauradas.')
  }

  return <div>
    <PageTitle title="Configurações" subtitle="Ajuste o app ao seu jeito de tocar. Tudo fica salvo neste dispositivo."
      actions={<>
        <Button onClick={exportData}><Download size={15} /> Exportar</Button>
        <Button onClick={() => fileRef.current?.click()}><Upload size={15} /> Importar</Button>
        <Button onClick={restore}><RotateCcw size={15} /> Restaurar</Button>
        <Button variant="primary" onClick={save}><Save size={15} /> Salvar</Button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Importar configurações"
          onChange={(e) => { void importData(e.target.files?.[0]); e.target.value = '' }} />
      </>} />
    <p className="mb-4 flex items-center gap-2 text-sm text-muted"><Wifi size={15} /> Modo local ativo · {db.songs.length} cifras e {db.repertoires.length} repertórios neste dispositivo</p>
    <Tabs value={tab} onChange={setTab} tabs={TABS} />

    {tab === 'appearance' && <>
      <Group title="Tema e leitura">{choice('theme', 'Tema', THEMES)}{choice('accentColor', 'Cor de destaque', ACCENTS)}
        {choice('fontFamily', 'Fonte', FONTS)}{number('fontSize', 'Tamanho da fonte', 12, 28, 'Em pontos.')}
        {choice('lineSpacing', 'Espaçamento entre linhas', SPACING)}</Group>
      <Group title="Cores da cifra">{color('background', 'Fundo')}{color('text', 'Texto')}{color('chord', 'Acordes')}
        {color('chorus', 'Refrão')}{color('tab', 'Tablatura')}{color('secondVoice', 'Segunda voz')}</Group>
    </>}

    {tab === 'view' && <Group title="O que aparece na cifra">
      {toggle('showLyricsAndChords', 'Exibir acordes e letra')}
      {toggle('showUppercase', 'Letra em maiúsculas')}
      {toggle('showPreviewOnHover', 'Prévia ao passar o mouse')}
      {toggle('compactMode', 'Modo compacto')}
      {toggle('highlightCurrentSection', 'Destacar a seção atual')}
      {number('sectionNavOpacity', 'Transparência do menu de seções', 20, 100, 'Ajusta o menu flutuante de Intro, Verso e Refrão sobre a cifra. Quanto menor, mais discretos ficam os botões.')}
    </Group>}

    {tab === 'features' && <>
      <Group title="Busca e reconhecimento">
        {toggle('voiceSearch', 'Busca por voz')}{toggle('soundRecognition', 'Reconhecimento de música pelo som')}
        {toggle('voiceSongSelection', 'Escolher música por voz')}{toggle('repertoireGallery', 'Galeria de repertórios')}
      </Group>
      <Group title="Apresentação">
        {toggle('globalMetronome', 'Metrônomo')}{toggle('videoLoop', 'Repetir vídeo em loop')}
        {toggle('autoBpmDetection', 'Detecção automática de BPM')}{toggle('quickTranspose', 'Transposição rápida')}
      </Group>
      <Group title="Histórico e impressão">
        {toggle('showRecentlyViewed', 'Mostrar músicas recentes')}
        {number('recentlyViewedCount', 'Quantidade de recentes', 1, 20)}
        {toggle('pdfDefaultIncludeLyrics', 'Incluir letra no PDF')}
        {toggle('pdfDefaultIncludeNotes', 'Incluir anotações no PDF')}
        {toggle('printChords', 'Imprimir acordes')}{toggle('printSections', 'Imprimir seções')}
        {toggle('printPageNumbers', 'Numerar páginas')}
      </Group>
    </>}

    {tab === 'music' && <Group title="Preferências musicais">
      {choice('instrument', 'Instrumento', INSTRUMENTS)}{choice('defaultTuning', 'Afinação', TUNINGS)}
      {toggle('showInvertedChords', 'Acordes invertidos (canhoto)')}{toggle('showDiagrams', 'Mostrar diagramas de acordes')}
      {choice('diagramStyle', 'Estilo dos diagramas', DIAGRAMS)}{toggle('preferSharps', 'Preferir sustenidos')}
      {toggle('showOriginalKey', 'Mostrar tom original')}
    </Group>}

    {tab === 'scroll' && <Group title="Rolagem automática">
      {toggle('autoScrollEnabled', 'Ativar rolagem automática')}
      {number('scrollSpeed', 'Velocidade', 1, 8, '1 é bem devagar; 8 é bem rápido.')}
      {toggle('scrollSmooth', 'Rolagem suave')}
      {toggle('pauseOnManualScroll', 'Pausar quando eu rolar manualmente')}
    </Group>}

    {tab === 'offline' && <>
      <Group title="Funcionamento sem internet">
        {toggle('offline', 'Permitir uso offline')}{toggle('autoSync', 'Sincronização automática')}
        {number('cacheSize', 'Espaço de cache (MB)', 10, 500)}
      </Group>
      <Group title="Backups">
        {toggle('autoBackup', 'Backup automático')}{choice('backupFrequency', 'Frequência', FREQUENCY)}
        {toggle('cloudBackup', 'Guardar backup na nuvem')}
        <p className="pt-2 text-xs text-muted">Use Exportar no topo para baixar um arquivo com preferências, cifras e repertórios. Importar traz tudo de volta.</p>
      </Group>
    </>}

    {tab === 'advanced' && <>
      <Group title="Sincronização e avisos">
        {number('syncInterval', 'Intervalo de sincronização (minutos)', 1, 60)}
        {toggle('browserNotifications', 'Avisos no navegador')}{toggle('emailNotifications', 'Avisos por e-mail')}
        {toggle('notifyNewSongs', 'Avisar sobre novas cifras')}{toggle('notifyRepertoireChanges', 'Avisar sobre repertórios')}
      </Group>
      <Group title="Acessibilidade e desempenho">
        {toggle('highContrast', 'Alto contraste')}{toggle('largeButtons', 'Botões maiores')}
        {toggle('screenReader', 'Apoio a leitor de tela')}{toggle('keyboardShortcuts', 'Atalhos de teclado')}
        {toggle('reducedMotion', 'Reduzir animações')}{toggle('hardwareAcceleration', 'Aceleração gráfica')}
        {toggle('lazyLoadImages', 'Carregar imagens sob demanda')}
      </Group>
      <Group title="Perfil e opções técnicas">
        {toggle('profilePublic', 'Perfil público')}{toggle('showActivity', 'Mostrar atividade')}
        {toggle('allowInvites', 'Permitir convites')}
        {toggle('developerMode', 'Modo desenvolvedor')}{toggle('betaFeatures', 'Recursos em teste')}
        {toggle('analytics', 'Estatísticas de uso')}{toggle('crashReports', 'Relatórios de erro')}
      </Group>
    </>}

    {tab === 'stage' && <>
      <Group title="Palco">
        {toggle('keyboardShortcuts', 'Atalhos de teclado no visualizador')}
        {toggle('globalMetronome', 'Metrônomo no visualizador')}
        {toggle('showDiagrams', 'Diagramas na cifra')}
        <p className="pt-2 text-xs text-muted">No visualizador: ← e → mudam de seção, Espaço avança, + e - transpõem a cifra, j e k rolam a página.</p>
      </Group>
      <Group title="Pedal e teclado">
        <p className="py-2 text-sm">Com um pedal MIDI conectado, os botões avançam ou voltam de seção. Sem pedal, as teclas abaixo fazem o mesmo:</p>
        <p className="pb-2 font-mono text-xs text-muted">n: próxima · p: anterior · + / -: tom · j / k: rolagem · h: mostrar ou ocultar acordes</p>
        <p className="pt-2 text-xs text-muted">O reconhecimento de pedal usa a API Web MIDI do navegador, quando disponível.</p>
      </Group>
    </>}
  </div>
}
