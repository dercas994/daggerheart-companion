import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { useToast } from './ui'

/**
 * Collega il calendario personale (Google, Apple, Outlook): un link segreto con le
 * sessioni confermate di tutte le campagne, che il calendario aggiorna da solo.
 */
export function CalendarLink({ compact }: { compact?: boolean }) {
  const { be } = useApp()
  const toast = useToast()
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  const [guide, setGuide] = useState(false)
  useEffect(() => { be.calendarUrl().then(setUrl).catch(() => setUrl(null)) }, [be])
  if (url === undefined) return null
  if (url === null) return compact ? null : <p className="hint">Il calendario da collegare non è disponibile qui.</p>
  const webcal = url.replace(/^https?:/, 'webcal:')
  // Google non accetta bene l'iscrizione da link: si incolla l'indirizzo nella sua pagina "Da URL"
  const google = 'https://calendar.google.com/calendar/u/0/r/settings/addbyurl'
  async function copy() {
    try { await navigator.clipboard.writeText(url!); toast({ text: 'Link copiato' }) } catch { prompt('Copia questo link', url!) }
  }
  async function regen() {
    if (!confirm('Creare un link nuovo? Il vecchio smette di funzionare e dovrai ricollegare il calendario.')) return
    try { setUrl(await be.calendarUrl(true)); toast({ text: 'Link nuovo pronto: ricollega il calendario' }) } catch (e) { toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) }
  }
  return (
    <section className={`cal-link ${compact ? '' : 'panel'}`}>
      <h3>Collega il tuo calendario</h3>
      <p className="hint">Nel calendario del telefono o del computer compaiono da sole le sessioni che il master ha confermato (non le date solo proposte), tranne quelle a cui hai risposto “Non ci sono”, con un promemoria due ore prima. Se il master cambia data o la annulla, si aggiorna anche lì.</p>
      <div className="btn-row">
        <a className="btn btn-ghost small" href={google} target="_blank" rel="noopener" onClick={() => { navigator.clipboard?.writeText(url).catch(() => {}); setGuide(true) }}>Google Calendar</a>
        <a className="btn btn-ghost small" href={webcal}>iPhone, iPad e Mac</a>
        <button className="btn btn-ghost small" onClick={copy}>Copia il link</button>
      </div>
      {guide && (
        <ol className="cal-guide">
          <li>Il link del tuo calendario è già copiato.</li>
          <li>Nella pagina di Google che si è aperta, incollalo nel campo <b>URL del calendario</b> e premi <b>Aggiungi calendario</b>.</li>
          <li>Fallo da computer, o dal browser del telefono in versione desktop: l’app Google Calendar non permette di aggiungere calendari da link. Una volta aggiunto, lo vedi anche sul telefono.</li>
          <li>Le sessioni compaiono nel calendario “GdR Companion”. La prima volta Google può metterci un po’.</li>
        </ol>
      )}
      <p className="hint small">Per Outlook o altri calendari usa “Copia il link” e aggiungilo come calendario da Internet. Google controlla gli aggiornamenti ogni qualche ora, Apple più spesso. Il link è personale: non condividerlo. <button className="btn-link" onClick={regen}>Crea un link nuovo</button></p>
    </section>
  )
}
