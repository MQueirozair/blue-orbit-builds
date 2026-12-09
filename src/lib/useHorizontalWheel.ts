import { useEffect, useRef } from 'react'

/**
 * Faz a roda do mouse rolar horizontalmente enquanto houver conteúdo escondido.
 * No fim da faixa, devolve o evento para a página (scroll vertical continua normal).
 */
export function useHorizontalWheel<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const onWheel = (event: WheelEvent) => {
      const max = el.scrollWidth - el.clientWidth
      if (max <= 0 || !event.deltaY) return

      const pixels = event.deltaMode === 1
        ? event.deltaY * 16
        : event.deltaMode === 2
          ? event.deltaY * el.clientWidth
          : event.deltaY

      const next = Math.max(0, Math.min(max, el.scrollLeft + pixels))
      if (next === el.scrollLeft) return

      event.preventDefault()
      el.scrollLeft = next
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  return ref
}
