import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { useToast } from './ui'

/** Apre un indirizzo fuori dall'app (nell'APK Google non accetta l'accesso dentro la WebView). */
function openOutside(url: string) {
  const cap = (window as any).Capacitor
  const browser = cap?.isNativePlatform?.() ? (cap.Plugins?.Browser ?? cap.registerPlugin?.('Browser')) : null
  if (browser?.open) browser.open({ url })
  else location.href = url
}

/**
 * Impostazioni del calendario, nell'Account: si collega una volta sola e valgono per
 * tutte le campagne. Google: l'app crea un calendario "GdR Companion" e ci mette le
 * sessioni confermate (ogni evento ha il nome della campagna). Apple e altri: link da iscrivere.
 */
export function CalendarLink() {
  const { be } = useApp()
  const toast = useToast()
  const [g, setG] = useState<{ configured: boolean; linked: boolean; email: string | null } | null>(null)
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [other, setOther] = useState(false)
  // se è collegato, ogni volta che apro l'Account riallineo il mio calendario Google
  const load = () => be.googleStatus().then(x => { setG(x); if (x.linked) be.googleSync().catch(() => {}) }).catch(() => setG({ configured: false, linked: false, email: null }))
  useEffect(() => {
    load()
    be.calendarUrl().then(setUrl).catch(() => setUrl(null))
    // tornando nell'app dopo aver dato il permesso a Google
    const vis = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [be])
  if (url === undefined || g === null) return null
  if (url === null && !g.configured) return null

  async function connect() {
    setBusy(true)
    try { openOutside(await be.googleConnectUrl()) } catch (e) { toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) } finally { setBusy(false) }
  }
  async function unlink() {
    if (!confirm('Scollegare Google Calendar? Il calendario “GdR Companion” viene tolto dal tuo account Google.')) return
    setBusy(true)
    try { await be.googleUnlink(); toast({ text: 'Google Calendar scollegato' }); load() } catch (e) { toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) } finally { setBusy(false) }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url!); toast({ text: 'Link copiato' }) } catch { prompt('Copia questo link', url!) }
  }
  async function regen() {
    if (!confirm('Creare un link nuovo? Il vecchio smette di funzionare e dovrai ricollegare il calendario.')) return
    try { setUrl(await be.calendarUrl(true)); toast({ text: 'Link nuovo pronto: ricollega il calendario' }) } catch (e) { toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) }
  }
  const webcal = url?.replace(/^https?:/, 'webcal:')

  return (
    <section className="cal-link">
      <h3>Calendario</h3>
      <p className="hint">Le sessioni confermate di tutte le tue campagne finiscono da sole nel tuo calendario, con il nome della campagna e un promemoria due ore prima. Le date solo proposte no, e nemmeno quelle a cui rispondi “Non ci sono”.</p>
      {g.configured && (g.linked
        ? <div className="cal-google on">
            <span>Google Calendar collegato{g.email ? <> a <b>{g.email}</b></> : ''}: trovi le sessioni nel calendario “GdR Companion”.</span>
            <button className="btn btn-ghost small" disabled={busy} onClick={unlink}>Scollega</button>
          </div>
        : <div className="cal-google">
            <button className="btn btn-primary small" disabled={busy} onClick={connect}>Collega Google Calendar</button>
            <span className="hint">Google ti chiede il permesso una volta sola. Vedrai l’avviso “app non verificata”: premi <b>Avanzate</b> e poi <b>Vai a GdR Companion</b>.</span>
          </div>)}
      {url && (
        <details className="cal-other" open={other || !g.configured} onToggle={e => setOther((e.target as HTMLDetailsElement).open)}>
          <summary>iPhone, Mac, Outlook e altri calendari</summary>
          <div className="btn-row">
            <a className="btn btn-ghost small" href={webcal}>Apri in Calendario (Apple)</a>
            <button className="btn btn-ghost small" onClick={copy}>Copia il link</button>
          </div>
          <p className="hint small">Su iPhone e Mac il link si aggiunge con un tocco. Per Outlook e gli altri, incolla il link come “calendario da Internet”. Il link è personale: non condividerlo. <button className="btn-link" onClick={regen}>Crea un link nuovo</button></p>
        </details>
      )}
    </section>
  )
}
