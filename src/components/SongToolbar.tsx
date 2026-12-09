import { CircleDot, Download, Grid3x3, Maximize2, Minus, Plus, RotateCcw, Play, Pause, Printer } from 'lucide-react'
import { Button } from './ui'

export type SongToolbarProps = {
  keyLabel?: string
  tempoLabel?: string
  fontSize?: number
  downloaded?: boolean
  pedalActive?: boolean
  autoScrollActive?: boolean
  sectionGridOpen?: boolean
  onDownload?: () => void
  onReset?: () => void
  onFullscreen?: () => void
  onPedal?: () => void
  onAutoScroll?: () => void
  onSectionGrid?: () => void
  onExport?: () => void
  onFontSizeChange?: (size: number) => void
}

export default function SongToolbar({
  keyLabel = 'C', tempoLabel = '', fontSize = 18, downloaded = false,
  pedalActive = false, autoScrollActive = false, sectionGridOpen = false,
  onDownload, onReset, onFullscreen, onPedal, onAutoScroll, onSectionGrid, onExport, onFontSizeChange,
}: SongToolbarProps) {
  return <div role="toolbar" aria-label="Controles da cifra" className="mb-3 flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-surface-2/60 p-2">
    {keyLabel && <span className="rounded-pill bg-accent/15 px-2 py-1 text-xs font-semibold text-accent">{keyLabel}</span>}
    {tempoLabel && <span className="text-xs text-muted">{tempoLabel}</span>}
    <span className="ml-1 flex items-center gap-1 text-xs text-muted">
      <button aria-label="Diminuir fonte" className="rounded p-1 hover:bg-surface-3" onClick={() => onFontSizeChange?.(fontSize - 1)}><Minus size={13} /></button>
      <span aria-label="Tamanho da fonte" className="min-w-[32px] text-center">{fontSize}px</span>
      <button aria-label="Aumentar fonte" className="rounded p-1 hover:bg-surface-3" onClick={() => onFontSizeChange?.(fontSize + 1)}><Plus size={13} /></button>
    </span>
    <span className="mx-1 h-5 w-px bg-border" />
    <Button size="sm" variant="ghost" aria-label="Baixar cifra" title={downloaded ? 'Remover download' : 'Baixar cifra'} onClick={onDownload}><Download size={16} /></Button>
    <Button size="sm" variant="ghost" aria-label="Reiniciar visualização" title="Reiniciar visualização" onClick={onReset}><RotateCcw size={16} /></Button>
    <Button size="sm" variant="ghost" aria-label="Tela cheia" title="Tela cheia" onClick={onFullscreen}><Maximize2 size={16} /></Button>
    <Button size="sm" variant={pedalActive ? 'primary' : 'ghost'} aria-label="Pedal" aria-pressed={pedalActive} title="Pedal" onClick={onPedal}><CircleDot size={16} /></Button>
    <Button size="sm" variant={autoScrollActive ? 'primary' : 'ghost'} aria-label={autoScrollActive ? 'Parar auto-scroll' : 'Iniciar auto-scroll'} title="Auto-scroll" onClick={onAutoScroll}>
      {autoScrollActive ? <Pause size={16} /> : <Play size={16} />}
    </Button>
    <Button size="sm" variant={sectionGridOpen ? 'primary' : 'ghost'} aria-label="Grade de seções" title="Grade de seções" onClick={onSectionGrid}><Grid3x3 size={16} /></Button>
    <Button size="sm" variant="ghost" aria-label="Exportar cifra" title="Imprimir / Exportar PDF" onClick={onExport}><Printer size={16} /></Button>
  </div>
}
