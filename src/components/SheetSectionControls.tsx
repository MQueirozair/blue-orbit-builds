import SectionNavGrid, { type SectionNavItem } from './SectionNavGrid'

export type SheetSectionControlsProps = {
  sections: SectionNavItem[]
  activeSection?: string
  activeLine?: number
  activeKey?: string
  compact?: boolean
  opacity?: number
  onSelect?: (section: SectionNavItem) => void
  onHide?: () => void
  showFloating?: boolean
  showBottomBar?: boolean
}

export default function SheetSectionControls({
  sections, activeSection, activeLine, activeKey, compact, opacity, onSelect, onHide,
  showFloating = true, showBottomBar: _showBottomBar = true,
}: SheetSectionControlsProps) {
  if (!sections.length) return null
  // A barra fixa de partes no rodapé foi removida do app inteiro: ela cobria
  // notas, comentários e botões. A seleção continua disponível nas abas/painel lateral.
  void _showBottomBar
  return <>
    {showFloating && <SectionNavGrid
      sections={sections}
      activeSection={activeSection}
      activeLine={activeLine}
      activeKey={activeKey}
      compact={compact}
      opacity={opacity}
      onSelect={onSelect}
      onHide={onHide}
    />}
  </>
}
