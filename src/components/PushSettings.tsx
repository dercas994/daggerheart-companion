import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { APK_URL } from './AppDownload'
import { PUSH_KINDS, disablePush, enablePush, inApp, isIOS, pushState, thisDeviceEndpoint, type PushState } from '../lib/push'
import type { PushDevice } from '../lib/types'
import { ErrorLine, useAsync, useToast } from './ui'

/** Nell'Account: notifiche su questo dispositivo e quali avvisi ricevere. */
export function PushSettings() {
  const { be } = useApp()
  const toast = useToast()
  const [st, setSt] = useState<PushState | null>(null)
  const [off, setOff] = useState<string[] | null>(null)
  const [devices, setDevices] = useState<PushDevice[]>([])
  const [mine, setMine] = useState<string | null>(null)
  const act = useAsync()
  // stato di QUESTO dispositivo: "attive" solo se il server lo conosce davvero
  const refresh = async () => {
    try {
      const [state, list, ep] = await Promise.all([pushState(), be.listPushDevices().catch(() => [] as PushDevice[]), thisDeviceEndpoint().catch(() => null)])
      setDevices(list); setMine(ep)
      setSt(state === 'on' && ep && !list.some(d => d.endpoint === ep) ? 'off' : state)
    } catch { setSt('unsupported') }
  }
  useEffect(() => { refresh(); be.getPushOff().then(setOff).catch(() => setOff([])) }, [be])
  if (st === null) return null

  async function on() {
    const ok = await act.run(async () => { await enablePush(be); return true })
    await refresh()
    if (ok !== undefined) toast({ text: 'Notifiche attive su questo dispositivo' }); refresh()
  }
  async function test() {
    // nell'app la prova arriva dopo qualche secondo, così si fa in tempo a chiuderla
    if (inApp()) toast({ text: 'Esci dall’app: la prova arriva tra 8 secondi' })
    const r = await act.run(() => be.testPush(inApp() ? 8 : 0))
    if (r) toast({ text: r.sent ? `Prova inviata a ${r.sent} ${r.sent === 1 ? 'dispositivo' : 'dispositivi'}` : 'Nessun dispositivo ha ricevuto la prova: riattiva le notifiche', tone: r.sent ? undefined : 'error' })
  }
  async function toggleKind(k: string) {
    const next = off!.includes(k) ? off!.filter(x => x !== k) : [...off!, k]
    setOff(next)
    await be.setPushOff(next).catch(e => toast({ text: e.message, tone: 'error' }))
  }

  const when = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : null
  return (
    <section className="push-settings">
      <h3>Notifiche</h3>
      <p className="field-title">Questo dispositivo</p>
      {st === 'on' && <p className="hint">Attive: gli avvisi della campanella arrivano qui anche ad app chiusa.</p>}
      {st === 'off' && <p className="hint">Non attive. Attivale per ricevere qui gli avvisi della campanella (sessioni, promemoria, materiale nuovo) anche ad app chiusa.</p>}
      {st === 'denied' && <p className="hint">Hai bloccato le notifiche per {inApp() ? 'l’app' : 'questo sito'}. Per riattivarle apri le impostazioni {inApp() ? 'del telefono, alla voce GdR Companion' : 'del browser (il lucchetto accanto all’indirizzo)'} e consenti le notifiche.</p>}
      {st === 'ios-install' && (
        <div className="push-ios">
          <p className="hint">Su iPhone e iPad Apple permette le notifiche solo all’app aggiunta alla schermata Home, non a Safari:</p>
          <ol>
            <li>tocca <b>Condividi</b> in Safari (il quadrato con la freccia in su);</li>
            <li>scegli <b>Aggiungi alla schermata Home</b>;</li>
            <li>apri GdR Companion dalla Home e torna qui ad attivarle.</li>
          </ol>
        </div>
      )}
      {st === 'unsupported' && <p className="hint">{inApp() ? 'Nell’app Android le notifiche arrivano con il prossimo aggiornamento. Intanto puoi attivarle dal sito, aperto in Chrome.' : isIOS() ? 'Serve iOS 16.4 o più recente.' : 'Questo browser non supporta le notifiche. Prova con Chrome, Edge, Firefox o Safari.'}</p>}
      {st === 'app-update' && <p className="hint">Per le notifiche nell’app serve l’ultima versione: <a href={APK_URL}>scarica l’aggiornamento</a> e installalo sopra quella che hai.</p>}
      <ErrorLine error={act.error} />
      <div className="btn-row">
        {st === 'off' && <button className="btn btn-primary small" disabled={act.busy} onClick={on}>{act.busy ? 'Attivo…' : 'Attiva le notifiche'}</button>}
        {st === 'on' && <>
          <button className="btn btn-ghost small" disabled={act.busy} onClick={test}>Manda una prova</button>
          <button className="btn btn-ghost small" disabled={act.busy} onClick={async () => { await act.run(() => disablePush(be)); refresh() }}>Disattiva qui</button>
        </>}
      </div>
      {devices.length > 0 && <>
        <p className="field-title">I tuoi dispositivi</p>
        <ul className="push-devices">
          {devices.map(d => (
            <li key={d.id}>
              <span><b>{d.label || (d.kind === 'fcm' ? 'App Android' : 'Browser')}</b>{d.endpoint === mine && <em> questo</em>}
                <small className="hint">{d.last_ok ? ` ultima notifica arrivata il ${when(d.last_ok)}` : ` attivato il ${when(d.created_at)}`}</small></span>
              <button className="btn-link" onClick={async () => {
                await be.deletePushSubscription(d.endpoint).catch(() => {})
                if (d.endpoint === mine) await disablePush(be).catch(() => {})
                refresh()
              }}>Togli</button>
            </li>
          ))}
        </ul>
      </>}
      {off && (
        <details className="push-kinds">
          <summary>Quali avvisi ricevere</summary>
          <p className="hint">Valgono per tutti i tuoi dispositivi. La campanella nell’app li mostra comunque tutti.</p>
          {PUSH_KINDS.map(k => (
            <label key={k.k} className="check">
              <input type="checkbox" checked={!off.includes(k.k)} onChange={() => toggleKind(k.k)} />
              <span>{k.label}</span>
            </label>
          ))}
        </details>
      )}
    </section>
  )
}
