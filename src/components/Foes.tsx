import { useEffect, useRef, useState } from 'react'
import { useApp } from '../App'
import { FOE_STATES } from '../lib/foes'
import type { EncounterView } from '../lib/types'

/** Nemici dello scontro in corso come li vedono i giocatori: nome e stato, niente numeri. */
export function FoesBoard({ campaignId, gm = false }: { campaignId: string; gm?: boolean }) {
  const { be } = useApp()
  const [v, setV] = useState<EncounterView | null>(null)
  const prev = useRef<Record<string, number>>({})
  const [hit, setHit] = useState<Record<string, number>>({})
  useEffect(() => {
    let alive = true
    be.getEncounterView(campaignId).then(x => { if (alive && x) { remember(x, false); setV(x) } }).catch(() => {})
    const off = be.subscribe(campaignId, { onFoes: x => { remember(x, true); setV(x) } })
    return () => { alive = false; off() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [be, campaignId])
  /** chi è peggiorato lampeggia per un attimo */
  function remember(x: EncounterView, flash: boolean) {
    const worse: Record<string, number> = {}
    for (const f of x.foes) {
      if (flash && prev.current[f.uid] != null && f.state > prev.current[f.uid]) worse[f.uid] = Date.now()
      prev.current[f.uid] = f.state
    }
    if (Object.keys(worse).length) {
      setHit(h => ({ ...h, ...worse }))
      setTimeout(() => setHit(h => Object.fromEntries(Object.entries(h).filter(([k]) => !(k in worse)))), 1200)
    }
  }
  if (!v?.encounter_id || v.foes.length === 0) return null
  const up = v.foes.filter(f => f.state < 4).length
  return (
    <section className="panel foes-board" aria-live="polite">
      <div className="section-head">
        <h2>{v.name || 'Scontro'}</h2>
        <span className="foes-count">{up === 0 ? 'Tutti abbattuti' : `${up} ${up === 1 ? 'nemico' : 'nemici'} in piedi`}</span>
      </div>
      {gm && <p className="hint">Così vedono lo scontro i giocatori: nomi e condizioni, senza Punti Ferita né Difficoltà.</p>}
      <ul className="foes-list">
        {v.foes.map(f => (
          <li key={f.uid} className={`foe s${f.state} ${hit[f.uid] ? 'hit' : ''}`}>
            <span className="foe-name">{f.name}</span>
            <span className="foe-meter" aria-hidden="true">{[0, 1, 2, 3].map(i => <i key={i} className={i < 4 - f.state ? 'on' : ''} />)}</span>
            <span className="foe-state">{FOE_STATES[f.state]}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
