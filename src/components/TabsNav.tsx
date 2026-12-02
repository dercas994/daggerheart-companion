import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Barra delle schede della campagna. Sul telefono le schede non stanno tutte:
 * una sfumatura sui bordi dice che si può scorrere, e la scheda aperta viene sempre portata in vista
 * (anche quando ci arrivi da una notifica, per esempio il Calendario in fondo).
 */
export function TabsNav({ active, children }: { active: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const max = el.scrollWidth - el.clientWidth
      el.classList.toggle('fade-l', el.scrollLeft > 4)
      el.classList.toggle('fade-r', max - el.scrollLeft > 4)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update); ro.observe(el)
    return () => { el.removeEventListener('scroll', update); ro.disconnect() }
  }, [])
  useEffect(() => {
    const el = ref.current, sel = el?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!el || !sel) return
    const l = sel.offsetLeft - el.offsetLeft, r = l + sel.offsetWidth
    if (l < el.scrollLeft + 16) el.scrollTo({ left: Math.max(0, l - 24), behavior: 'smooth' })
    else if (r > el.scrollLeft + el.clientWidth - 16) el.scrollTo({ left: r - el.clientWidth + 24, behavior: 'smooth' })
  }, [active])
  return <nav ref={ref} className="tabs campaign-tabs" role="tablist">{children}</nav>
}
