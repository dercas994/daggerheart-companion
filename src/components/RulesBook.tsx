import { useMemo, useState, type ReactNode } from 'react'
import { RULES } from '../data/rules'
import { WS_RULES } from '../data/wsRules'
import { TT_RULES } from '../data/totemRules'
import { KB_RULES } from '../data/kobRules'
import { Sheet } from './ui'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Testo con **grassetto** e righe "- " come elenco. */
function Body({ text }: { text: string }) {
  const bold = (t: string) => t.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))
  const lines = text.split('\n')
  const out: ReactNode[] = []
  let list: string[] = []
  const flush = () => { if (list.length) { out.push(<ul key={out.length}>{list.map((l, i) => <li key={i}>{bold(l)}</li>)}</ul>); list = [] } }
  for (const l of lines) {
    if (l.startsWith('- ')) list.push(l.slice(2))
    else { flush(); if (l.trim()) out.push(<p key={out.length}>{bold(l)}</p>) }
  }
  flush()
  return <>{out}</>
}

/** Bigino delle regole: capitoli richiudibili e ricerca. */
export function RulesBook({ open, onClose, game }: { open: boolean; onClose: () => void; game?: 'daggerheart' | 'wildsea' | 'totem' | 'kob' }) {
  const ws = game === 'wildsea'
  const ttg = game === 'totem'
  const kbg = game === 'kob'
  const RULES_ = ws ? WS_RULES : ttg ? TT_RULES : kbg ? KB_RULES : RULES
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const hits = useMemo(() => {
    const n = norm(q.trim())
    if (!n) return null
    return RULES_.flatMap(s => s.topics.filter(t => norm(t.h + ' ' + t.body).includes(n)).map(t => ({ s, t })))
  }, [q, RULES_])
  return (
    <Sheet open={open} onClose={onClose} title="Bigino delle regole" wide>
      <input className="best-search" type="search" placeholder={kbg ? 'Cerca: segnalini, paura, pozioni…' : ttg ? 'Cerca: trauma, nodo, fantasma…' : ws ? 'Cerca: riduzione, svolta, fardello…' : 'Cerca: vantaggio, riposo, Vulnerabile…'} value={q} onChange={e => setQ(e.target.value)} />
      {hits ? (
        <div className="rules-hits">
          {hits.length === 0 && <p className="empty">Nessuna regola con queste parole.</p>}
          {hits.map(({ s, t }) => (
            <article key={s.id + t.h} className="rule-topic">
              <h4>{t.h} <small>{s.title}</small></h4>
              <Body text={t.body} />
            </article>
          ))}
        </div>
      ) : (
        <div className="rules-chapters">
          {RULES_.map(s => (
            <section key={s.id} className={`rules-ch ${openId === s.id ? 'open' : ''}`}>
              <button className="rules-head" aria-expanded={openId === s.id} onClick={() => setOpenId(openId === s.id ? null : s.id)}>
                <span>{s.title}</span><span className="rules-chev" aria-hidden="true">›</span>
              </button>
              {openId === s.id && (
                <div className="rules-body">
                  {s.topics.map(t => <article key={t.h} className="rule-topic"><h4>{t.h}</h4><Body text={t.body} /></article>)}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
      <p className="hint rules-src">{kbg ? 'Riassunto delle regole di Kids on Brooms. Per i casi dubbi fa fede il manuale.' : ttg ? 'Riassunto delle regole di Totem. Per i casi dubbi fa fede il manuale.' : ws ? 'Riassunto delle regole di The Wildsea. Per i casi dubbi fa fede il manuale.' : 'Riassunto delle regole del Daggerheart SRD. Per i casi dubbi fa fede il manuale.'}</p>
    </Sheet>
  )
}

/** Icona del libro degli incantesimi. */
export function SpellbookIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" />
      <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3" />
      <path d="M12 6.5l1.1 2.3 2.4.3-1.8 1.7.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.7 2.4-.3z" fill="currentColor" stroke="none" />
    </svg>
  )
}
