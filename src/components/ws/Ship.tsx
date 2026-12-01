import { useCallback, useEffect, useRef, useState } from 'react'
import type { Backend } from '../../lib/types'
import {
  CREW_KIND, DESIGN_PARTS, MODULE_KINDS, newId, RATINGS, ratingDice, shipOf, sizeTrack, type CrewKind, type WsShip,
} from '../../lib/wildsea'
import { Spinner, Stepper, useToast } from '../ui'
import { BlurArea, BlurInput } from './bits'
import { Track } from './Track'

/** Nave della ciurma, sincronizzata in tempo reale tra tutti i membri. */
export function useShip(be: Backend, campaignId: string) {
  const [ship, setShip] = useState<WsShip | null>(null)
  const ref = useRef<WsShip | null>(null)
  ref.current = ship
  useEffect(() => {
    let alive = true
    be.getShip(campaignId).then(d => alive && setShip(shipOf(d as Partial<WsShip>))).catch(() => alive && setShip(shipOf(null)))
    const off = be.subscribe(campaignId, { onShip: d => setShip(shipOf(d as Partial<WsShip>)) })
    return () => { alive = false; off() }
  }, [be, campaignId])
  const save = useCallback(async (p: Partial<WsShip>) => {
    const next = { ...(ref.current ?? shipOf(null)), ...p }
    setShip(next)
    await be.saveShip(campaignId, next as unknown as Record<string, unknown>)
  }, [be, campaignId])
  return { ship, save }
}

export function ShipTab({ be, campaignId, onRollRating }: { be: Backend; campaignId: string; onRollRating: (label: string, dice: number) => void }) {
  const { ship, save } = useShip(be, campaignId)
  const toast = useToast()
  const [edit, setEdit] = useState(false)
  if (!ship) return <Spinner />
  const set = (p: Partial<WsShip>) => save(p).catch(e => toast({ text: e.message, tone: 'error' }))

  return (
    <div className="ws-ship">
      <header className="ws-ship-head">
        <ShipMark />
        <BlurInput className="ws-ship-name" value={ship.name ?? ''} placeholder="Nome della nave" maxLength={60} aria-label="Nome della nave" onCommit={v => set({ name: v })} />
        <button className="btn btn-ghost small" onClick={() => setEdit(!edit)}>{edit ? 'Fatto' : 'Modifica caselle'}</button>
      </header>

      <section>
        <h2>Tracciati base</h2>
        <ul className="ws-ratings">
          {RATINGS.map(r => {
            const t = ship.ratings[r.id]
            const dice = ratingDice(t)
            return (
              <li key={r.id}>
                <span className="ws-rating-name"><b>{r.name}</b><small>{r.short}</small></span>
                <Track label={r.name} track={t} onChange={tt => set({ ratings: { ...ship.ratings, [r.id]: tt } })} />
                {edit
                  ? <Stepper value={t.length} min={1} max={6} onChange={n => set({ ratings: { ...ship.ratings, [r.id]: sizeTrack(t, n) } })} />
                  : <button className="btn btn-ghost small" disabled={!dice} onClick={() => onRollRating(r.name, dice)}>Tira {dice}d6</button>}
              </li>
            )
          })}
        </ul>
        <p className="hint">Si tirano tanti d6 quante le caselle libere. Un danno segna una casella.</p>
      </section>

      <section>
        <h2>Design</h2>
        <div className="two-col">
          {DESIGN_PARTS.map(p => (
            <label key={p.id} className="field"><span>{p.name}</span>
              <BlurInput value={ship.design[p.id] ?? ''} maxLength={80} onCommit={v => set({ design: { ...ship.design, [p.id]: v } })} />
            </label>
          ))}
        </div>
      </section>

      <section>
        <h2>Moduli</h2>
        {MODULE_KINDS.map(k => {
          const list = ship.modules.filter(m => m.kind === k.id)
          return (
            <div key={k.id} className="ws-mod-group">
              <h3>{k.name}</h3>
              {list.map(m => (
                <div key={m.id} className="ws-mod">
                  <BlurInput value={m.name} placeholder="Nome" maxLength={60} aria-label={`${k.name}: nome`} onCommit={v => set({ modules: ship.modules.map(x => (x.id === m.id ? { ...x, name: v } : x)) })} />
                  <BlurInput value={m.details} placeholder="Effetto" maxLength={200} aria-label={`${k.name}: effetto`} onCommit={v => set({ modules: ship.modules.map(x => (x.id === m.id ? { ...x, details: v } : x)) })} />
                  <button className="ws-x" aria-label={`Togli ${m.name}`} onClick={() => set({ modules: ship.modules.filter(x => x.id !== m.id) })}>×</button>
                </div>
              ))}
              <button className="btn-link" onClick={() => set({ modules: [...ship.modules, { id: newId(), kind: k.id, name: '', details: '' }] })}>Aggiungi {k.name.toLowerCase()}</button>
            </div>
          )
        })}
      </section>

      <section>
        <h2>Ciurma</h2>
        {ship.crew.length === 0 && <p className="empty">Ufficiali, squadre e animali di bordo.</p>}
        <div className="ws-cards">
          {ship.crew.map(m => (
            <article key={m.id} className="ws-card">
              <div className="ws-card-row">
                <BlurInput value={m.name} placeholder="Nome" maxLength={60} aria-label="Nome" onCommit={v => set({ crew: ship.crew.map(x => (x.id === m.id ? { ...x, name: v } : x)) })} />
                <select value={m.kind} aria-label="Tipo" onChange={e => set({ crew: ship.crew.map(x => (x.id === m.id ? { ...x, kind: e.target.value as CrewKind } : x)) })}>
                  {(Object.keys(CREW_KIND) as CrewKind[]).map(k => <option key={k} value={k}>{CREW_KIND[k]}</option>)}
                </select>
              </div>
              <div className="ws-card-row">
                <Track label={m.name || 'Ciurma'} track={m.track} onChange={t => set({ crew: ship.crew.map(x => (x.id === m.id ? { ...x, track: t } : x)) })} />
                {edit && <Stepper value={m.track.length} min={1} max={6} onChange={n => set({ crew: ship.crew.map(x => (x.id === m.id ? { ...x, track: sizeTrack(x.track, n) } : x)) })} />}
              </div>
              <BlurArea rows={2} value={m.details} placeholder="Dettagli" onCommit={v => set({ crew: ship.crew.map(x => (x.id === m.id ? { ...x, details: v } : x)) })} />
              <button className="btn-link danger" onClick={() => set({ crew: ship.crew.filter(x => x.id !== m.id) })}>Togli dalla ciurma</button>
            </article>
          ))}
        </div>
        <button className="btn btn-ghost" onClick={() => set({ crew: [...ship.crew, { id: newId(), name: '', kind: 'ufficiale', details: '', track: [0, 0, 0] }] })}>Aggiungi alla ciurma</button>
      </section>

      <section>
        <h2>Carico e passeggeri</h2>
        {ship.cargo.map(m => (
          <div key={m.id} className="ws-mod">
            <BlurInput value={m.name} placeholder="Cosa o chi" maxLength={60} aria-label="Carico" onCommit={v => set({ cargo: ship.cargo.map(x => (x.id === m.id ? { ...x, name: v } : x)) })} />
            <BlurInput value={m.details} placeholder="Dettagli" maxLength={200} aria-label="Dettagli" onCommit={v => set({ cargo: ship.cargo.map(x => (x.id === m.id ? { ...x, details: v } : x)) })} />
            <button className="ws-x" aria-label={`Togli ${m.name}`} onClick={() => set({ cargo: ship.cargo.filter(x => x.id !== m.id) })}>×</button>
          </div>
        ))}
        <button className="btn-link" onClick={() => set({ cargo: [...ship.cargo, { id: newId(), name: '', details: '' }] })}>Aggiungi carico o passeggero</button>
      </section>

      <section className="two-col">
        <div>
          <h2>Fondi</h2>
          <div className="ws-funds">
            <span>Usati</span><Stepper value={ship.funds.used} min={0} max={99} onChange={n => set({ funds: { ...ship.funds, used: n } })} />
            <span>Totali</span><Stepper value={ship.funds.total} min={0} max={99} onChange={n => set({ funds: { ...ship.funds, total: n } })} />
          </div>
        </div>
        <div>
          <h2>Reputazione</h2>
          {ship.reputation.map(r => (
            <div key={r.id} className="ws-mod rep">
              <BlurInput value={r.name} placeholder="Fazione o porto" maxLength={50} aria-label="Con chi" onCommit={v => set({ reputation: ship.reputation.map(x => (x.id === r.id ? { ...x, name: v } : x)) })} />
              <Stepper value={r.value} min={-5} max={5} onChange={n => set({ reputation: ship.reputation.map(x => (x.id === r.id ? { ...x, value: n } : x)) })} />
              <button className="ws-x" aria-label={`Togli ${r.name}`} onClick={() => set({ reputation: ship.reputation.filter(x => x.id !== r.id) })}>×</button>
            </div>
          ))}
          <button className="btn-link" onClick={() => set({ reputation: [...ship.reputation, { id: newId(), name: '', value: 0 }] })}>Aggiungi reputazione</button>
        </div>
      </section>

      <section>
        <h2>Condizioni</h2>
        <BlurArea rows={2} value={ship.conditions} placeholder="Falla a prua, motore che tossisce…" onCommit={v => set({ conditions: v })} />
        <h2>Appunti</h2>
        <BlurArea rows={4} value={ship.notes} placeholder="Rotte, debiti, porti amici" onCommit={v => set({ notes: v })} />
      </section>
    </div>
  )
}

/** Sagoma della nave: uno scafo che fende le chiome, con le ruote-battistrada. */
function ShipMark() {
  return (
    <svg className="ws-ship-mark" viewBox="0 0 64 40" width="64" height="40" aria-hidden="true">
      <path className="sea" d="M0 31 q6 -5 12 0 t12 0 t12 0 t12 0 t16 0 V40 H0z" />
      <path className="hull" d="M8 22 h46 l-6 9 H14z" />
      <path className="mast" d="M30 22 V4 M30 6 l14 8 H30" />
      <circle className="wheel" cx="20" cy="30" r="3.2" />
      <circle className="wheel" cx="42" cy="30" r="3.2" />
    </svg>
  )
}
