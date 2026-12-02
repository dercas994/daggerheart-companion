import { useEffect, useState } from 'react'
import type { Character, Spotlight } from '../lib/types'
import { useApp } from '../App'
import { Avatar } from './Portrait'
import { useToast } from './ui'

/** Chi ha la scena adesso, sincronizzato per tutto il tavolo. */
export function useSpotlight(campaignId: string) {
  const { be } = useApp()
  const [s, setS] = useState<Spotlight>({ id: null })
  useEffect(() => {
    let alive = true
    be.getTableState(campaignId).then(d => alive && d?.spotlight && setS(d.spotlight as Spotlight)).catch(() => {})
    const off = be.subscribe(campaignId, { onTableState: d => d.spotlight && setS(d.spotlight as Spotlight) })
    return () => { alive = false; off() }
  }, [be, campaignId])
  return [s, setS] as const
}

/**
 * Il riflettore di Daggerheart: chi ha la scena. Chiunque al tavolo lo passa con un tocco;
 * il conteggio aiuta a vedere chi è rimasto in ombra. Il master lo azzera a inizio sessione.
 */
export function SpotlightBar({ campaignId, characters, gmId, isGm, state }: {
  campaignId: string; characters: Character[]; gmId: string; isGm: boolean; state: ReturnType<typeof useSpotlight>
}) {
  const { be } = useApp()
  const toast = useToast()
  const [s, setS] = state
  const counts = s.counts ?? {}
  // i PNG alleati sono del master: il riflettore è per i personaggi dei giocatori
  const pcs = characters.filter(c => c.owner_id !== gmId)
  if (!pcs.length) return null

  async function pass(target: string | null, reset = false) {
    const prev = s
    if (!reset) setS({ ...s, id: target })
    try { setS(await be.setSpotlight(campaignId, target, reset)) }
    catch (e) { setS(prev); toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) }
  }

  // chi è rimasto più in ombra, se il divario è evidente
  const turns = pcs.map(c => counts[c.id] ?? 0)
  const min = Math.min(...turns), max = Math.max(...turns)
  const shadow = max - min >= 2 ? pcs.filter(c => (counts[c.id] ?? 0) === min) : []
  const holder = s.id === 'gm' ? 'Il master' : pcs.find(c => c.id === s.id)?.name

  return (
    <section className="spotlight panel" aria-label="Riflettore">
      <div className="spot-head">
        <h2>Riflettore</h2>
        <span className="spot-now" aria-live="polite">{holder ? <>La scena è di <b>{holder}</b></> : 'Tocca chi ha la scena'}</span>
        {isGm && Object.keys(counts).length > 0 && <button className="btn-link" onClick={() => pass(s.id === 'gm' ? 'gm' : null, true)}>Nuova sessione</button>}
      </div>
      <div className="spot-row" role="group" aria-label="Passa il riflettore">
        {pcs.map(c => {
          const on = s.id === c.id
          return (
            <button key={c.id} type="button" className={`spot-chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => pass(on ? null : c.id)}
              title={on ? 'Togli il riflettore' : `Passa la scena a ${c.name}`}>
              <span className="spot-beam" aria-hidden="true" />
              <Avatar url={c.data.portrait_url} name={c.name} accent={c.data.accent} accent2={c.data.accent2} size={40} />
              <span className="spot-name">{c.name.split(' ')[0]}</span>
              {!!counts[c.id] && <span className="spot-n" title="Volte che ha avuto la scena in questa sessione">{counts[c.id]}</span>}
            </button>
          )
        })}
        <button type="button" className={`spot-chip gm ${s.id === 'gm' ? 'on' : ''}`} aria-pressed={s.id === 'gm'} onClick={() => pass(s.id === 'gm' ? null : 'gm')}
          title="Il master prende la scena (per esempio quando spende Paura)">
          <span className="spot-beam" aria-hidden="true" />
          <span className="spot-gm-icon" aria-hidden="true">M</span>
          <span className="spot-name">Master</span>
          {!!counts.gm && <span className="spot-n">{counts.gm}</span>}
        </button>
      </div>
      {shadow.length > 0 && <p className="hint spot-hint">Finora {shadow.map(c => c.name.split(' ')[0]).join(' e ')} {shadow.length > 1 ? 'hanno' : 'ha'} avuto poco spazio.</p>}
    </section>
  )
}
