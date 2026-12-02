import { enablePush, pushState, type PushState } from '../lib/push'
import { APK_URL } from './AppDownload'
import { IS_DEMO } from '../lib/demoFlag'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AppNotification, UpcomingSession } from '../lib/types'
import { useApp } from '../App'

const ICON: Record<string, string> = { materiale: '✉', data: '📅', sessione: '🎲', annullata: '✕', voto: '✓', resoconto: '📜', appunto: '✎', promemoria: '⏰' }

function ago(iso: string) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (m < 1) return 'adesso'
  if (m < 60) return `${m} min fa`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} ${h === 1 ? 'ora' : 'ore'} fa`
  const d = Math.round(h / 24)
  return d === 1 ? 'ieri' : `${d} giorni fa`
}

/** "oggi alle 21:00", "domani alle 21:00", "sabato alle 21:00" */
export function whenShort(iso: string) {
  const t = new Date(iso), now = new Date()
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const dd = Math.round((day(t) - day(now)) / 864e5)
  const hh = t.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
  if (dd === 0) return `oggi alle ${hh}`
  if (dd === 1) return `domani alle ${hh}`
  if (dd < 7) return `${t.toLocaleDateString('it-IT', { weekday: 'long' })} alle ${hh}`
  return `${t.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })} alle ${hh}`
}

/**
 * La campanella in alto: avvisi su materiali, date, resoconti e appunti condivisi.
 * In cima, se si gioca entro un giorno e mezzo, il promemoria della sessione.
 */
export function Bell() {
  const { be } = useApp()
  const [items, setItems] = useState<AppNotification[]>([])
  const [soon, setSoon] = useState<UpcomingSession[]>([])
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const pop = useRef<HTMLDivElement>(null)

  const load = useCallback(() => {
    be.listNotifications().then(setItems).catch(() => {})
    be.listUpcomingSessions().then(xs => setSoon(xs.filter(x => Date.parse(x.starts_at) - Date.now() < 36 * 3600e3))).catch(() => {})
  }, [be])
  useEffect(() => {
    load()
    const off = be.onNotifications(load)
    const vis = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', vis)
    const t = setInterval(load, 5 * 60000)
    return () => { off(); document.removeEventListener('visibilitychange', vis); clearInterval(t) }
  }, [be, load])
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => { const t = e.target as Node; if (!box.current?.contains(t) && !pop.current?.contains(t)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  const unread = items.filter(n => !n.read_at).length
  const badge = unread + soon.length
  // il numero anche nel titolo della scheda del browser
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, '')
    document.title = unread ? `(${unread}) ${base}` : base
  }, [unread])

  async function openItem(n: AppNotification) {
    setOpen(false)
    if (!n.read_at) { setItems(xs => xs.map(x => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x))); be.readNotifications([n.id]).catch(() => {}) }
    if (n.link) location.hash = n.link.replace(/^#/, '')
  }
  async function readAll() {
    setItems(xs => xs.map(x => ({ ...x, read_at: x.read_at ?? new Date().toISOString() })))
    await be.readNotifications().catch(() => {})
  }
  async function clear() {
    if (!confirm('Cancellare tutte le notifiche?')) return
    setItems([])
    await be.clearNotifications().catch(() => {})
  }

  return (
    <div className="bell" ref={box}>
      <button className={`icon-btn bell-btn ${badge ? 'has' : ''}`} aria-label={badge ? `Notifiche, ${badge} nuove` : 'Notifiche'} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 17V11a6 6 0 0 1 12 0v6l1.6 2H4.4L6 17Z" /><path d="M10 21a2.2 2.2 0 0 0 4 0" /></svg>
        {badge > 0 && <span className="bell-n" aria-hidden="true">{badge > 9 ? '9+' : badge}</span>}
      </button>
      {open && createPortal(
        <div className="bell-pop" role="dialog" aria-label="Notifiche" ref={pop}>
          <div className="bell-head">
            <b>Notifiche</b>
            {unread > 0 && <button className="btn-link" onClick={readAll}>Segna tutte come lette</button>}
          </div>
          <ul className="bell-list">
            {soon.map(s => (
              <li key={'s' + s.id}>
                <button className="bell-item soon" onClick={() => { setOpen(false); location.hash = `/c/${s.campaign_id}/calendario` }}>
                  <span className="bell-ic" aria-hidden="true">{ICON.promemoria}</span>
                  <span className="bell-txt"><b>Si gioca {whenShort(s.starts_at)}</b><span>{s.campaign_name}</span></span>
                </button>
              </li>
            ))}
            {items.map(n => (
              <li key={n.id}>
                <button className={`bell-item ${n.read_at ? '' : 'new'}`} onClick={() => openItem(n)}>
                  <span className="bell-ic" aria-hidden="true">{ICON[n.kind] ?? '•'}</span>
                  <span className="bell-txt"><b>{n.title}</b>{n.body && <span>{n.body}</span>}<small>{ago(n.created_at)}</small></span>
                </button>
              </li>
            ))}
            {!items.length && !soon.length && <li className="bell-empty">Nessuna notifica. Qui ti avvisiamo quando il master ti manda qualcosa, propone una data o esce un resoconto.</li>}
          </ul>
          <PushNudge />
          {items.length > 0 && <div className="bell-foot"><button className="btn-link" onClick={clear}>Cancella tutte</button></div>}
        </div>,
        document.body,
      )}
    </div>
  )
}

/** Nella campanella: invito ad attivare le notifiche sul dispositivo, finché non lo fai o lo chiudi. */
function PushNudge() {
  const { be } = useApp()
  const [st, setSt] = useState<PushState | null>(null)
  const [hide, setHide] = useState(() => { try { return localStorage.getItem('gc:push-nudge') === 'no' } catch { return false } })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { if (!IS_DEMO) pushState().then(setSt).catch(() => {}) }, [])
  if (hide || !st || !['off', 'ios-install', 'app-update'].includes(st)) return null
  const no = () => { setHide(true); try { localStorage.setItem('gc:push-nudge', 'no') } catch { /* ignore */ } }
  return (
    <div className="bell-nudge">
      <span>{st === 'off' ? 'Ricevi questi avvisi anche ad app chiusa.' : st === 'ios-install' ? 'Su iPhone: aggiungi l’app alla schermata Home (Condividi, Aggiungi alla schermata Home) per ricevere le notifiche.' : 'Con la versione nuova dell’app ricevi le notifiche sul telefono.'}{err && <small className="error"> {err}</small>}</span>
      <div>
        {st === 'off' && <button className="btn btn-primary small" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { await enablePush(be); setSt(await pushState()) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) } }}>{busy ? 'Attivo…' : 'Attiva'}</button>}
        {st === 'app-update' && <a className="btn btn-primary small" href={APK_URL}>Scarica</a>}
        <button className="btn-link" onClick={no}>Non ora</button>
      </div>
    </div>
  )
}
