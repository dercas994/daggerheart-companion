import { useMemo, useState } from 'react'
import { ASPECT_KIND, type AspectKind } from '../../lib/wildsea'
import type { Background, BgAspect, WsContent } from '../../lib/wsContent'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Aspetti del manuale: prima quelli di stirpe, origine e ruolo scelti, poi tutti con la ricerca. */
export function AspectCatalog({ content, prefer, taken, full, onPick }: {
  content: WsContent; prefer: Background[]; taken: string[]; full?: boolean; onPick: (a: BgAspect, from: Background) => void
}) {
  const [mode, setMode] = useState<'sugg' | 'all'>(prefer.length ? 'sugg' : 'all')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<AspectKind | ''>('')
  const all = useMemo(() => content.bg.flatMap(b => b.aspects.map(a => ({ a, b }))), [content])
  const list = mode === 'sugg'
    ? prefer.flatMap(b => b.aspects.map(a => ({ a, b })))
    : all.filter(({ a, b }) => (!kind || a.kind === kind) && (!q.trim() || norm(`${a.name} ${a.text} ${b.name}`).includes(norm(q.trim()))))
  return (
    <section className="ws-catalog">
      <div className="section-head">
        <h3>Dal manuale</h3>
        <div className="seg tight" role="radiogroup" aria-label="Quali aspetti">
          <button type="button" role="radio" aria-checked={mode === 'sugg'} className={mode === 'sugg' ? 'sel' : ''} disabled={!prefer.length} onClick={() => setMode('sugg')}>I tuoi</button>
          <button type="button" role="radio" aria-checked={mode === 'all'} className={mode === 'all' ? 'sel' : ''} onClick={() => setMode('all')}>Tutti</button>
        </div>
      </div>
      {mode === 'all' && (
        <div className="ws-cat-filter">
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cerca: lama, spiriti, resistenza…" aria-label="Cerca un aspetto" />
          <select value={kind} onChange={e => setKind(e.target.value as AspectKind | '')} aria-label="Tipo">
            <option value="">Tutti i tipi</option>
            {(Object.keys(ASPECT_KIND) as AspectKind[]).map(k => <option key={k} value={k}>{ASPECT_KIND[k]}</option>)}
          </select>
        </div>
      )}
      {list.length === 0 && <p className="empty">Nessun aspetto con queste parole.</p>}
      <div className="ws-cards">
        {list.slice(0, 80).map(({ a, b }) => {
          const has = taken.includes(a.name)
          return (
            <article key={b.id + a.name} className={`ws-card cat k-${a.kind} ${has ? 'taken' : ''}`}>
              <header className="ws-card-head">
                <h3>{a.name}</h3>
                <span className="ws-kind">{ASPECT_KIND[a.kind]} da {a.size}</span>
              </header>
              <p className="ws-card-text">{a.text}</p>
              <div className="ws-cat-foot">
                <small>{b.name}</small>
                <button type="button" className="btn btn-ghost small" disabled={has || full} onClick={() => onPick(a, b)}>{has ? 'Preso' : 'Prendi'}</button>
              </div>
            </article>
          )
        })}
      </div>
      {list.length > 80 && <p className="hint">Mostro i primi 80: restringi la ricerca.</p>}
    </section>
  )
}
