// Indicador da linha atual durante um loop, compartilhado pela cifra e pelo carrossel.
export default function CurrentLineIndicator({ line, show = true }: { line: number; show?: boolean }) {
  if (!show) return null
  return <p aria-label="Linha atual" className="no-print mb-3 text-xs font-semibold text-accent">
    Linha atual / Linha {line + 1}
  </p>
}
