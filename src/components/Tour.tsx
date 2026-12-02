import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../App'
import { PRIVACY_VERSION } from '../lib/privacy'

/**
 * Giro di benvenuto: pochi passi sulla pagina iniziale, con un faretto sulle cose vere
 * (giochi, campanella, account). Si vede una volta per versione, su qualsiasi dispositivo.
 * Chi era già iscritto prima delle novità lo vede come "Ci sono novità".
 * Per rivederlo: Account → "Rivedi il giro" (evento gc:tour).
 */
export const TOUR_VERSION = 1
/** Quando sono uscite le novità raccontate dal giro: chi si è iscritto prima le vede come novità. */
const NEWS_SINCE = '2026-12-02T09:00:00Z'

interface Step { target?: string; title: string; body: React.ReactNode }

function steps(veteran: boolean): Step[] {
  return [
    veteran
      ? { title: 'Ci sono novità', body: 'Notifiche, calendario delle sessioni, materiali segreti e appunti condivisi. Ti mostro dove trovarli: ci vuole mezzo minuto.' }
      : { title: 'Benvenuto su GdR Companion', body: 'Il quaderno del vostro tavolo: schede, tiri, appunti e sessioni. Ti faccio fare un giro veloce, puoi saltarlo quando vuoi.' },
    { target: '.game-card', title: 'Scegli il gioco', body: 'Dentro ogni gioco ci sono le tue campagne. Per entrare in quella di un amico ti serve il codice del master; se fai tu il master, ne crei una nuova.' },
    { target: '.bell-btn', title: 'Le notifiche', body: 'Qui arrivano le date proposte, le sessioni fissate, i materiali che il master ti manda e gli appunti condivisi. Tocca un avviso per andarci.' },
    { target: '.user-btn', title: 'Il tuo account', body: <>Nome, password e <b>Calendario</b>: collega Google o Apple una volta sola e le sessioni confermate compaiono da sole nel tuo calendario, per tutte le campagne.</> },
    {
      title: 'Dentro una campagna',
      body: (
        <ul className="tour-tabs">
          <li><b>Tavolo</b> il gruppo, i tiri, lo stato della partita</li>
          <li><b>Appunti</b> le tue note: private o condivise col tavolo</li>
          <li><b>Materiali</b> lettere, mappe e indizi del master</li>
          <li><b>Calendario</b> l’ultima scheda: proponi o vota le date</li>
        </ul>
      ),
    },
  ]
}

export function Tour() {
  const { be, user, setUser } = useApp()
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const veteran = !!user.joined && user.joined < NEWS_SINCE

  // si apre da solo la prima volta (dopo l'informativa), o a richiesta dall'Account
  const due = user.tour_seen !== undefined && user.tour_seen < TOUR_VERSION && user.privacy_version === PRIVACY_VERSION
  useEffect(() => { if (due) { const t = setTimeout(() => { setI(0); setOpen(true) }, 600); return () => clearTimeout(t) } }, [due])
  useEffect(() => {
    const again = () => { setI(0); setOpen(true) }
    window.addEventListener('gc:tour', again)
    return () => window.removeEventListener('gc:tour', again)
  }, [])

  const list = steps(veteran)
  const step = list[i]
  const close = useCallback(() => {
    setOpen(false)
    if ((user.tour_seen ?? 0) < TOUR_VERSION) {
      setUser({ ...user, tour_seen: TOUR_VERSION })
      be.setTourSeen(TOUR_VERSION).catch(() => {})
    }
  }, [be, user, setUser])

  // dove sta la cosa da illuminare (si aggiorna se la pagina si sposta)
  useLayoutEffect(() => {
    if (!open) return
    const measure = () => {
      const el = step.target ? document.querySelector<HTMLElement>(step.target) : null
      setRect(el && el.offsetParent !== null ? el.getBoundingClientRect() : null)
    }
    // tutto ciò che indico sta in cima alla pagina iniziale
    if (i === 0) window.scrollTo({ top: 0 })
    measure()
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, true)
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [open, i, step?.target])

  useEffect(() => { if (open) card.current?.focus({ preventScroll: true }) }, [open, i])
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight' && i < list.length - 1) setI(i + 1)
      else if (e.key === 'ArrowLeft' && i > 0) setI(i - 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open, i, list.length, close])

  if (!open || !step) return null
  const last = i === list.length - 1
  const pad = 8
  const hole = rect && { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }
  // la scheda sta sotto la cosa illuminata, o sopra se sotto non c'è posto
  const vh = window.innerHeight
  const below = hole ? hole.top + hole.height + 14 : 0
  const pos: React.CSSProperties = !hole ? {} : below + 230 < vh
    ? { top: below }
    : { bottom: vh - hole.top + 14 }

  return createPortal(
    <div className={`tour ${hole ? 'has-hole' : 'centered'}`} role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {hole
        ? <div className="tour-hole" style={hole} aria-hidden="true" />
        : <div className="tour-dim" aria-hidden="true" />}
      <div className="tour-card" ref={card} tabIndex={-1} style={pos} key={i}>
        <p className="tour-step">{i + 1} di {list.length}</p>
        <h2 id="tour-title">{step.title}</h2>
        <div className="tour-body">{step.body}</div>
        <div className="tour-foot">
          {!last && <button type="button" className="btn-link" onClick={close}>Salta</button>}
          <span className="tour-dots" aria-hidden="true">{list.map((_, j) => <i key={j} className={j === i ? 'on' : ''} />)}</span>
          {i > 0 && <button type="button" className="btn btn-ghost small" onClick={() => setI(i - 1)}>Indietro</button>}
          <button type="button" className="btn btn-primary small" onClick={() => (last ? close() : setI(i + 1))}>{last ? 'Inizia' : 'Avanti'}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Riapre il giro (dall'Account): torna alla pagina iniziale, dove ci sono le cose da indicare. */
export function replayTour() {
  if (!/^#\/?$/.test(location.hash)) location.hash = '#/'
  setTimeout(() => window.dispatchEvent(new Event('gc:tour')), 350)
}
