import { Pause, Play, RotateCcw, Repeat2 } from 'lucide-react'
import { Button, Select } from './ui'
import { loopDelays } from '../lib/songLoop'

export type SongLoopPanelProps = {
  sections?: string[]
  start: number
  end: number
  speed: number
  playing?: boolean
  onStartChange: (value: number) => void
  onEndChange: (value: number) => void
  onSpeedChange: (value: number) => void
  onPlay: () => void
  onStop: () => void
  onReset?: () => void
}

const speedOptions = Object.entries(loopDelays).map(([value, delay]) => ({ value: Number(value), label: `${value} · ${delay}ms` }))

export default function SongLoopPanel({
  sections = [], start, end, speed, playing = false,
  onStartChange, onEndChange, onSpeedChange, onPlay, onStop, onReset,
}: SongLoopPanelProps) {
  return <div className="card mb-3 flex flex-wrap items-end gap-3 p-3" aria-label="Loop de trecho">
    <span className="flex items-center gap-2 text-sm font-semibold"><Repeat2 size={16} className="text-accent" /> Loop de trecho</span>
    <Select aria-label="Início do loop" value={start} onChange={(e) => onStartChange(Number(e.target.value))} className="w-28">
      {sections.map((name, index) => <option key={`${name}-${index}`} value={index}>{index + 1} · {name}</option>)}
      {sections.length === 0 && <option value={start}>{start + 1}</option>}
    </Select>
    <Select aria-label="Fim do loop" value={end} onChange={(e) => onEndChange(Number(e.target.value))} className="w-28">
      {sections.map((name, index) => <option key={`${name}-${index}`} value={index}>{index + 1} · {name}</option>)}
      {sections.length === 0 && <option value={end}>{end + 1}</option>}
    </Select>
    <Select aria-label="Velocidade do loop" value={speed} onChange={(e) => onSpeedChange(Number(e.target.value))} className="w-36">
      {speedOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </Select>
    <Button size="sm" variant={playing ? 'secondary' : 'primary'} aria-label={playing ? 'Pausar loop' : 'Reproduzir loop'} onClick={onPlay}>
      {playing ? <Pause size={15} /> : <Play size={15} />} {playing ? 'Pausar' : 'Reproduzir'}
    </Button>
    <Button size="sm" variant="ghost" aria-label="Parar loop" onClick={onStop}>Parar</Button>
    {onReset && <Button size="sm" variant="ghost" aria-label="Reiniciar loop" onClick={onReset}><RotateCcw size={15} /></Button>}
  </div>
}
