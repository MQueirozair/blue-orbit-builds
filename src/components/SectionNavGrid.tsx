import { EyeOff, ListMusic, X } from 'lucide-react'
import { useState } from 'react'
import { ACTIVE_COLOR, abbreviateSection, DEFAULT_COLOR, sectionColor, withOpacity } from '../lib/sectionNav'
import { Button } from './ui'

export type SectionNavItem = { name: string; line: number; key?: string; label?: string }

export type SectionNavGridProps = {
  sections: SectionNavItem[]
  activeSection?: string
  activeLine?: number
  activeKey?: string
  compact?: boolean
  onSelect?: (section: SectionNavItem) => void
  onHide?: () => void
  defaultOpen?: boolean
  opacity?: number
}

export default function SectionNavGrid({ sections, activeSection, activeLine, activeKey, onSelect, onHide, defaultOpen = true, opacity = 100, compact = false }: SectionNavGridProps) {
  const [open, setOpen] = useState(defaultOpen)
  if (!open) return <Button size="sm" aria-label="Mostrar partes da música" className="fixed right-0 top-1/2 z-30 rounded-l-md" onClick={() => setOpen(true)}><ListMusic size={16} /> Partes</Button>

  const occurrences = new Map<string, number>()
  const isActive = (section: SectionNavItem) =>
    activeKey !== undefined && section.key !== undefined
      ? section.key === activeKey
      : section.name === activeSection || (activeLine !== undefined && section.line === activeLine)

  return <div className="fixed right-0 top-1/2 z-30 flex max-h-[70vh] -translate-y-1/2 flex-col gap-1 overflow-y-auto rounded-l-md border border-border py-1 pl-1"
    style={{ backgroundColor: withOpacity(DEFAULT_COLOR, opacity) }} aria-label="Partes da música">
    <Button size="sm" variant="ghost" aria-label="Fechar partes da música" className="mx-auto !min-h-0 !px-1 !py-0" onClick={() => setOpen(false)}><X size={13} /></Button>
    {sections.map((section) => {
      const occurrence = (occurrences.get(section.name) ?? 0) + 1
      occurrences.set(section.name, occurrence)
      const active = isActive(section)
      return <button key={`${section.name}-${section.line}`} type="button"
        title={section.label ?? section.name}
        aria-label={`Selecionar parte ${section.label ?? section.name}`}
        aria-current={active ? 'true' : undefined}
        aria-pressed={active}
        onClick={() => onSelect?.(section)}
        className={`flex items-center justify-center border font-bold transition-colors ${compact ? 'min-h-8 w-8 rounded-md text-[9px]' : 'min-h-[40px] w-11 rounded-l-md text-[10px]'}`}
        style={{
          backgroundColor: withOpacity(active ? ACTIVE_COLOR : sectionColor(section.name), opacity),
          color: active ? '#000000' : '#FFFFFF',
          borderColor: active ? '#FFFFFF' : 'rgba(255, 255, 255, 0.15)',
        }}>
        {abbreviateSection({ name: section.name, occurrence })}
      </button>
    })}
    {onHide && <Button size="sm" variant="ghost" aria-label="Esconder partes da música" className="mx-auto !min-h-0 !px-1 !py-0" onClick={onHide}><EyeOff size={13} /></Button>}
  </div>
}
