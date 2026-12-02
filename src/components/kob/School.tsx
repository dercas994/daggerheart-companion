import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useApp } from '../../App'
import { useToast } from '../ui'
import type { Character, Member } from '../../lib/types'
import {
  INTOLLERANZE, LIVELLI_INT, REL_LIST, REL_MODES, SCHOOL_QS, TONI, useKobEntries,
  type KobEntry, type RelList, type RelMode,
} from '../../lib/kob'
import { useKbContent } from '../../lib/kobContent'
import { Avatar } from '../Portrait'

/**
 * “Prima di giocare”: la creazione condivisa di Kids on Brooms, da fare al tavolo tutti insieme.
 * Confini, tono, la scuola, la sua storia e le dicerie, poi le domande sulle relazioni tra i personaggi.
 * Ogni contributo è una riga a sé, così più persone possono scrivere nello stesso momento.
 */
export function SchoolTab({ campaignId, isGm, members, characters }: { campaignId: string; isGm: boolean; members: Member[]; characters: Character[] }) {
  const { be, user } = useApp()
  const toast = useToast()
  const { items, setItems } = useKobEntries(campaignId)
  const content = useKbContent(be)
  const players = members.filter(m => m.role === 'player')
  const nameOf = (id: string | null) => (id ? members.find(m => m.user_id === id)?.display_name ?? 'Qualcuno' : '')
  const of = (kind: string, slot?: string) => items.filter(e => e.kind === kind && (slot == null || e.slot === slot))
  const mine = (e: KobEntry) => isGm || e.author_id === user.id

  async function add(kind: string, text: string, opts: { slot?: string; data?: Record<string, unknown>; anonymous?: boolean } = {}) {
    try { const e = await be.addKobEntry(campaignId, { kind, text, ...opts }); setItems(x => [...x, e as KobEntry]) } catch (err) { toast({ text: err instanceof Error ? err.message : String(err), tone: 'error' }) }
  }
  async function update(e: KobEntry, p: { text?: string; data?: Record<string, unknown> }) {
    setItems(x => x.map(y => (y.id === e.id ? { ...y, ...p } : y)))
    try { await be.updateKobEntry(e.id, p) } catch (err) { toast({ text: err instanceof Error ? err.message : String(err), tone: 'error' }) }
  }
  async function remove(e: KobEntry) {
    setItems(x => x.filter(y => y.id !== e.id))
    try { await be.deleteKobEntry(e.id) } catch (err) { toast({ text: err instanceof Error ? err.message : String(err), tone: 'error' }) }
  }
  /** Voce singola per slot (o per persona): se c'è la aggiorna, altrimenti la crea. */
  async function setOne(kind: string, slot: string, text: string, data: Record<string, unknown> = {}, perUser = false) {
    const cur = items.find(e => e.kind === kind && e.slot === slot && (!perUser || e.author_id === user.id))
    if (cur) { if (mine(cur)) await update(cur, { text, data }) }
    else await add(kind, text, { slot, data })
  }

  const done = {
    confini: of('linea').length + of('velo').length > 0,
    tono: of('tono').length > 0,
    scuola: SCHOOL_QS.every(q => of('scuola', q.slot).some(e => e.text.trim())),
    storia: of('storia').length > 0,
    dicerie: of('diceria').length > 0,
    relazioni: of('rel').length > 0,
  }

  return (
    <div className="kb-school">
      <header className="kb-school-head">
        <h2>Prima di giocare</h2>
        <p>Si fa al tavolo, tutti insieme e con calma: decidete i confini, inventate la vostra scuola di magia e poi come si conoscono i personaggi. Quello che scrivete compare a tutti mentre lo scrivete.</p>
      </header>

      <Step n={1} title="Confini" done={done.confini} intro="Cosa non volete vedere in gioco? Si scrive in anonimo e non si chiede il perché.">
        <Boundaries entries={items} isGm={isGm} onAdd={(kind, t) => add(kind, t, { anonymous: true })} onRemove={remove} />
      </Step>

      <Step n={2} title="Il tono" done={done.tono} intro="Serio, scherzoso o una via di mezzo? Ognuno dice la sua, poi trovate un accordo.">
        <div className="kb-tone">
          {TONI.map(t => {
            const votes = of('tono').filter(e => e.text === t.id)
            const me = votes.some(e => e.author_id === user.id)
            return (
              <button key={t.id} type="button" className={`kb-tone-opt ${me ? 'sel' : ''}`} aria-pressed={me} onClick={() => setOne('tono', 'voto', t.id, {}, true)}>
                <b>{t.name}</b>
                <small>{votes.length ? votes.map(v => nameOf(v.author_id)).join(', ') : 'nessuno'}</small>
              </button>
            )
          })}
        </div>
      </Step>

      <Step n={3} title="La nostra scuola" done={done.scuola} intro={players.length ? `Rispondete a turno, così tutti inventano lo stesso numero di cose. Il nome evidenziato è a chi tocca, ma può scrivere chiunque.` : 'Quando i giocatori entrano con il codice, le domande si dividono tra loro.'}>
        <div className="kb-qs">
          {SCHOOL_QS.map((q, i) => {
            const turn = players.length ? players[i % players.length] : null
            const answers = of('scuola', q.slot)
            return (
              <article key={q.slot} className="kb-q">
                <p className="kb-q-q">{q.q} {turn && <span className={`kb-turn ${turn.user_id === user.id ? 'me' : ''}`}>tocca a {turn.user_id === user.id ? 'te' : turn.display_name}</span>}</p>
                {answers.map(a => (
                  <Answer key={a.id} e={a} parts={q.parts} join={q.join} canEdit={mine(a)} author={nameOf(a.author_id)} onSave={(text, data) => update(a, { text, data })} onRemove={() => remove(a)} />
                ))}
                {(q.multi || answers.length === 0) && <NewAnswer parts={q.parts} join={q.join} ph={q.ph} multi={q.multi && answers.length > 0} onAdd={(text, data) => add('scuola', text, { slot: q.slot, data })} />}
              </article>
            )
          })}
        </div>
      </Step>

      <Step n={4} title="Un pezzo di storia" done={done.storia} intro="Ognuno racconta un evento del passato della scuola: un ex studente famoso, un fatto storico, una leggenda sulla sua fondazione. Non deve essere vero.">
        <Pile entries={of('storia')} nameOf={nameOf} canEdit={mine} onAdd={t => add('storia', t)} onSave={(e, t) => update(e, { text: t })} onRemove={remove}
          ph="Il fondatore sparì nel giorno dell’inaugurazione, lasciando solo il cappello" />
      </Step>

      <Step n={5} title="Le dicerie di oggi" done={done.dicerie} intro="Ognuno riporta una voce che gira adesso a scuola. Il master se le segna: alcune saranno vere, altre no.">
        <Pile entries={of('diceria')} nameOf={nameOf} canEdit={mine} onAdd={t => add('diceria', t)} onSave={(e, t) => update(e, { text: t })} onRemove={remove}
          ph="Il custode parla con i quadri, e i quadri gli rispondono" />
      </Step>

      <Step n={6} title="Il mondo fuori (facoltativo)" done={of('int').length > 0} intro="Le forme d’intolleranza esistono nel vostro mondo? Decidete insieme quanto pesano nella storia." optional>
        <div className="kb-int">
          {INTOLLERANZE.map(t => {
            const cur = of('int', t).at(-1)
            return (
              <div key={t} className="kb-int-row">
                <span>{t}</span>
                <select value={cur?.text ?? ''} aria-label={t} onChange={e => { const v = e.target.value; if (!v) return; if (cur && mine(cur)) update(cur, { text: v }); else add('int', v, { slot: t }) }}>
                  <option value="">Da decidere</option>
                  {LIVELLI_INT.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
            )
          })}
          <dl className="kb-int-legend">{LIVELLI_INT.map(l => <div key={l.id}><dt>{l.name}</dt><dd>{l.text}</dd></div>)}</dl>
        </div>
      </Step>

      <Step n={7} title="Chi conosce chi" done={done.relazioni} intro="Quando tutti hanno il personaggio, presentatelo al tavolo (tipo, grado, lezione preferita) e poi rispondete alle domande sugli altri, parlando in prima persona.">
        <Relations entries={items} characters={characters} isGm={isGm} me={user.id} nameOf={nameOf}
          questions={content?.questions ?? null}
          onMode={m => setOne('mode', 'rel', m)}
          onKnow={(key, known) => setOne('conosce', key, known ? 'si' : 'no', { known })}
          onAnswer={(from, to, list, n, text) => add('rel', text, { slot: `${from}>${to}`, data: { from, to, list, n } })}
          onSave={(e, t) => update(e, { text: t })} onRemove={remove} />
      </Step>
    </div>
  )
}

function Step({ n, title, intro, done, optional, children }: { n: number; title: string; intro: string; done: boolean; optional?: boolean; children: ReactNode }) {
  return (
    <section className={`kb-step ${done ? 'done' : ''} ${optional ? 'optional' : ''}`}>
      <div className="kb-step-n" aria-hidden="true">{done ? '✓' : n}</div>
      <div className="kb-step-body">
        <h3>{title}</h3>
        <p className="hint">{intro}</p>
        {children}
      </div>
    </section>
  )
}

function Boundaries({ entries, isGm, onAdd, onRemove }: { entries: KobEntry[]; isGm: boolean; onAdd: (kind: 'linea' | 'velo', t: string) => void; onRemove: (e: KobEntry) => void }) {
  const [t, setT] = useState('')
  const [kind, setKind] = useState<'linea' | 'velo'>('linea')
  const submit = (e: FormEvent) => { e.preventDefault(); if (t.trim()) { onAdd(kind, t.trim()); setT('') } }
  const list = (k: 'linea' | 'velo') => entries.filter(e => e.kind === k)
  return (
    <>
      <div className="kb-bounds">
        {(['linea', 'velo'] as const).map(k => (
          <div key={k} className={`kb-bound ${k}`}>
            <h4>{k === 'linea' ? 'Da evitare' : 'Solo fuori scena'}</h4>
            <small>{k === 'linea' ? 'Non entra nella storia.' : 'Può succedere, ma non si descrive.'}</small>
            {list(k).length === 0 ? <p className="empty">Niente, per ora.</p> : (
              <ul>{list(k).map(e => <li key={e.id}><span>{e.text}</span>{isGm && <button className="btn-link danger" aria-label={`Togli ${e.text}`} onClick={() => onRemove(e)}>×</button>}</li>)}</ul>
            )}
          </div>
        ))}
      </div>
      <form className="kb-add" onSubmit={submit}>
        <div className="seg small" role="radiogroup" aria-label="Dove va">
          <button type="button" role="radio" aria-checked={kind === 'linea'} className={kind === 'linea' ? 'sel' : ''} onClick={() => setKind('linea')}>Da evitare</button>
          <button type="button" role="radio" aria-checked={kind === 'velo'} className={kind === 'velo' ? 'sel' : ''} onClick={() => setKind('velo')}>Fuori scena</button>
        </div>
        <input value={t} maxLength={200} onChange={e => setT(e.target.value)} placeholder="ragni, bullismo, annegamento…" aria-label="Argomento" />
        <button className="btn btn-ghost small" disabled={!t.trim()}>Aggiungi in anonimo</button>
      </form>
      <p className="hint">Durante il gioco chiunque può dire <b>indietro</b> (rifacciamo diversamente), <b>pausa</b> (fermiamoci un attimo) o <b>avanti veloce</b> (succede, ma saltiamo la scena).</p>
    </>
  )
}

function Answer({ e, parts, join, canEdit, author, onSave, onRemove }: { e: KobEntry; parts?: [string, string]; join?: string; canEdit: boolean; author: string; onSave: (text: string, data: Record<string, unknown>) => void; onRemove: () => void }) {
  const [edit, setEdit] = useState(false)
  if (edit) return <NewAnswer parts={parts} join={join} ph="" initial={e} onAdd={(t, d) => { onSave(t, d); setEdit(false) }} onCancel={() => setEdit(false)} />
  const p = (e.data.parts as string[] | undefined)
  return (
    <div className="kb-ans">
      <p>{parts && p ? <>{p[0]} <span className="kb-ans-join">{join}</span> {p[1]}</> : e.text}</p>
      <small>{author}</small>
      {canEdit && <span className="kb-ans-tools"><button className="btn-link" onClick={() => setEdit(true)}>Modifica</button><button className="btn-link danger" onClick={onRemove}>Togli</button></span>}
    </div>
  )
}

function NewAnswer({ parts, join, ph, multi, initial, onAdd, onCancel }: { parts?: [string, string]; join?: string; ph: string; multi?: boolean; initial?: KobEntry; onAdd: (text: string, data: Record<string, unknown>) => void; onCancel?: () => void }) {
  const p0 = (initial?.data.parts as string[] | undefined) ?? ['', '']
  const [a, setA] = useState(parts ? p0[0] : initial?.text ?? '')
  const [b, setB] = useState(p0[1] ?? '')
  const ok = parts ? a.trim() && b.trim() : a.trim()
  const submit = (e: FormEvent) => {
    e.preventDefault(); if (!ok) return
    if (parts) onAdd(`${a.trim()} / ${b.trim()}`, { parts: [a.trim(), b.trim()] }); else onAdd(a.trim(), {})
    if (!initial) { setA(''); setB('') }
  }
  return (
    <form className="kb-add" onSubmit={submit}>
      {parts ? (
        <div className="kb-parts">
          <input value={a} maxLength={200} onChange={e => setA(e.target.value)} placeholder={parts[0]} aria-label="Prima parte" />
          <span className="kb-ans-join">{join}</span>
          <input value={b} maxLength={200} onChange={e => setB(e.target.value)} placeholder={parts[1]} aria-label="Seconda parte" />
        </div>
      ) : <input value={a} maxLength={300} onChange={e => setA(e.target.value)} placeholder={multi ? 'Un altro…' : ph} aria-label="Risposta" />}
      <button className="btn btn-ghost small" disabled={!ok}>{initial ? 'Salva' : multi ? 'Aggiungi' : 'Scrivi'}</button>
      {onCancel && <button type="button" className="btn-link" onClick={onCancel}>Annulla</button>}
    </form>
  )
}

function Pile({ entries, nameOf, canEdit, onAdd, onSave, onRemove, ph }: {
  entries: KobEntry[]; nameOf: (id: string | null) => string; canEdit: (e: KobEntry) => boolean; ph: string
  onAdd: (t: string) => void; onSave: (e: KobEntry, t: string) => void; onRemove: (e: KobEntry) => void
}) {
  return (
    <div className="kb-pile">
      {entries.map(e => <Answer key={e.id} e={e} canEdit={canEdit(e)} author={nameOf(e.author_id)} onSave={t => onSave(e, t)} onRemove={() => onRemove(e)} />)}
      <NewAnswer ph={ph} multi={entries.length > 0} onAdd={t => onAdd(t)} />
    </div>
  )
}

/* ------------------------------------------------------------------ relazioni */

const pairKey = (a: string, b: string) => [a, b].sort().join('|')

function Relations({ entries, characters, isGm, me, nameOf, questions, onMode, onKnow, onAnswer, onSave, onRemove }: {
  entries: KobEntry[]; characters: Character[]; isGm: boolean; me: string; nameOf: (id: string | null) => string
  questions: Record<RelList, string[]> | null
  onMode: (m: RelMode) => void; onKnow: (key: string, known: boolean) => void
  onAnswer: (from: string, to: string, list: RelList, n: number, text: string) => void
  onSave: (e: KobEntry, t: string) => void; onRemove: (e: KobEntry) => void
}) {
  const mode = (entries.find(e => e.kind === 'mode')?.text as RelMode | undefined) ?? 'parziale'
  const order = useMemo(() => [...characters].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '')), [characters])
  const rels = entries.filter(e => e.kind === 'rel')
  const used = (list: RelList) => new Set(rels.filter(r => r.data.list === list).map(r => r.data.n as number))
  const known = (a: string, b: string) => {
    const e = entries.find(x => x.kind === 'conosce' && x.slot === pairKey(a, b))
    return e ? !!e.data.known : null
  }
  const myChars = order.filter(c => c.owner_id === me)

  if (order.length < 2) return <p className="empty">Servono almeno due personaggi: quando i giocatori li creano, le domande compaiono qui.</p>

  return (
    <div className="kb-rel">
      <div className="kb-rel-mode">
        {REL_MODES.map(m => (
          <button key={m.id} type="button" className={`kb-tone-opt ${mode === m.id ? 'sel' : ''}`} aria-pressed={mode === m.id} disabled={!isGm} onClick={() => onMode(m.id)}>
            <b>{m.name}</b><small>{m.time}</small><span>{m.text}</span>
          </button>
        ))}
      </div>
      {!isGm && <p className="hint">La versione la sceglie il master.</p>}

      {myChars.map(mc => {
        const i = order.indexOf(mc)
        const targets = mode === 'rapida' ? [order[(i + 1) % order.length]] : order.filter(c => c.id !== mc.id)
        return (
          <div key={mc.id} className="kb-rel-mine">
            <h4>Le tue risposte, come {mc.name}</h4>
            {targets.map(t => <RelPair key={t.id} from={mc} to={t} mode={mode} known={known(mc.id, t.id)} rels={rels} used={used} questions={questions}
              onKnow={k => onKnow(pairKey(mc.id, t.id), k)} onAnswer={(l, n, text) => onAnswer(mc.id, t.id, l, n, text)} onSave={onSave} onRemove={onRemove} />)}
          </div>
        )
      })}

      <div className="kb-rel-web">
        <h4>Cosa sappiamo gli uni degli altri</h4>
        {rels.length === 0 && <p className="empty">Le risposte compaiono qui, per tutti.</p>}
        {order.map(c => {
          const about = rels.filter(r => r.data.to === c.id)
          if (!about.length) return null
          return (
            <article key={c.id} className="kb-rel-card">
              <header><Avatar url={(c.data as { portrait_url?: string }).portrait_url} name={c.name} size={32} /><b>{c.name}</b></header>
              <ul>
                {about.map(r => {
                  const from = order.find(x => x.id === r.data.from)
                  const q = questions?.[r.data.list as RelList]?.[(r.data.n as number) - 1]
                  return (
                    <li key={r.id} className={`l-${r.data.list}`}>
                      <small>{from?.name ?? nameOf(r.author_id)} · {REL_LIST[r.data.list as RelList]}{q ? `: ${q}` : ''}</small>
                      <p>{r.text}</p>
                    </li>
                  )
                })}
              </ul>
            </article>
          )
        })}
      </div>
    </div>
  )
}

function RelPair({ from, to, mode, known, rels, used, questions, onKnow, onAnswer, onSave, onRemove }: {
  from: Character; to: Character; mode: RelMode; known: boolean | null; rels: KobEntry[]; used: (l: RelList) => Set<number>
  questions: Record<RelList, string[]> | null
  onKnow: (k: boolean) => void; onAnswer: (l: RelList, n: number, text: string) => void; onSave: (e: KobEntry, t: string) => void; onRemove: (e: KobEntry) => void
}) {
  const [draw, setDraw] = useState<{ list: RelList; n: number } | null>(null)
  const [text, setText] = useState('')
  const mine = rels.filter(r => r.data.from === from.id && r.data.to === to.id)
  const theirs = rels.filter(r => r.data.from === to.id && r.data.to === from.id)
  // quante domande servono, e di che lista, secondo la versione scelta
  const need: RelList[] = known === false ? ['unk'] : known == null ? [] : mode === 'completa' ? ['pos', 'neg'] : [theirs[0]?.data.list === 'pos' ? 'neg' : theirs[0]?.data.list === 'neg' ? 'pos' : 'pos']
  const left = need.filter(l => !mine.some(m => m.data.list === l) || (mode !== 'completa' && mine.length === 0))
  const lists: RelList[] = known === false ? ['unk'] : ['pos', 'neg']

  function roll(list: RelList, avoid?: number) {
    const u = used(list); const max = questions?.[list]?.length || 20
    let n = 1 + Math.floor(Math.random() * max)
    if (u.has(n) || n === avoid) {
      // come sul manuale: si prende quella sopra o sotto ancora libera
      for (let d = 1; d < max; d++) { const up = n + d, dn = n - d; if (up <= max && !u.has(up) && up !== avoid) { n = up; break } if (dn >= 1 && !u.has(dn) && dn !== avoid) { n = dn; break } }
    }
    setDraw({ list, n }); setText('')
  }
  const q = draw && questions?.[draw.list]?.[draw.n - 1]
  const doneHere = mode === 'completa' ? left.length === 0 && known != null : mine.length > 0

  return (
    <div className={`kb-pair ${doneHere ? 'done' : ''}`}>
      <div className="kb-pair-head">
        <Avatar url={(to.data as { portrait_url?: string }).portrait_url} name={to.name} size={36} />
        <b>{to.name}</b>
        <div className="seg small" role="radiogroup" aria-label={`Conosci ${to.name}?`}>
          <button type="button" role="radio" aria-checked={known === true} className={known === true ? 'sel' : ''} onClick={() => onKnow(true)}>Vi conoscete</button>
          <button type="button" role="radio" aria-checked={known === false} className={known === false ? 'sel' : ''} onClick={() => onKnow(false)}>No</button>
        </div>
      </div>
      {mine.map(r => (
        <div key={r.id} className={`kb-ans l-${r.data.list}`}>
          <small>{REL_LIST[r.data.list as RelList]}: {questions?.[r.data.list as RelList]?.[(r.data.n as number) - 1]}</small>
          <p>{r.text}</p>
          <span className="kb-ans-tools"><button className="btn-link danger" onClick={() => onRemove(r)}>Togli</button></span>
        </div>
      ))}
      {known != null && !draw && !doneHere && (
        <div className="kb-pair-roll">
          {lists.map(l => (
            <button key={l} type="button" className={`btn ${need.includes(l) ? 'btn-primary' : 'btn-ghost'} small`} onClick={() => roll(l)}>Tira il d20: {REL_LIST[l].toLowerCase()}</button>
          ))}
          {known === true && mode !== 'completa' && <small className="hint">Positiva se le cose tra voi vanno per lo più bene, negativa se no.{theirs[0] ? ` ${to.name} ha risposto con una ${REL_LIST[theirs[0].data.list as RelList].toLowerCase()}: tocca a te l’altra.` : ''}</small>}
        </div>
      )}
      {draw && (
        <form className="kb-draw" onSubmit={e => { e.preventDefault(); if (text.trim()) { onAnswer(draw.list, draw.n, text.trim()); setDraw(null) } }}>
          <p className="kb-draw-q"><span className="kb-d20">{draw.n}</span>{q ?? 'Domanda non disponibile'}</p>
          <textarea rows={3} value={text} onChange={e => setText(e.target.value)} placeholder="Rispondi in prima persona: “Ci conosciamo da quando…”" autoFocus />
          <div className="btn-row">
            <button className="btn btn-primary small" disabled={!text.trim()}>Salva la risposta</button>
            <button type="button" className="btn-link" onClick={() => roll(draw.list, draw.n)}>Non va bene, un’altra</button>
            <button type="button" className="btn-link" onClick={() => setDraw(null)}>Annulla</button>
          </div>
        </form>
      )}
    </div>
  )
}

/** Riassunto della scuola, per il Tavolo. */
export function SchoolCard({ campaignId, href }: { campaignId: string; href: string }) {
  const { items } = useKobEntries(campaignId)
  const one = (slot: string) => items.find(e => e.kind === 'scuola' && e.slot === slot)
  const many = (slot: string) => items.filter(e => e.kind === 'scuola' && e.slot === slot).map(e => e.text)
  const nome = one('nome')?.text
  const preside = one('preside')?.data.parts as string[] | undefined
  const sport = one('passatempo')?.data.parts as string[] | undefined
  if (!nome) {
    return (
      <a className="panel kb-school-card empty-card" href={href}>
        <b>La vostra scuola non ha ancora un nome</b>
        <span>Prima di iniziare, inventatela insieme nella scheda Scuola: confini, tono, luoghi, dicerie e chi conosce chi.</span>
      </a>
    )
  }
  return (
    <a className="panel kb-school-card" href={href}>
      <span className="kb-crest" aria-hidden="true">{nome.trim()[0]?.toUpperCase()}</span>
      <div>
        <b>{nome}</b>
        {one('luogo') && <span>Si trova {one('luogo')!.text.replace(/^si trova\s+/i, '')}</span>}
        {preside && <span>Preside: {preside[0]}, celebre per {preside[1]}</span>}
        {sport && <span>Si gioca a: un misto di {sport[0]} e {sport[1]}</span>}
        {many('luoghi').length > 0 && <span>Luoghi: {many('luoghi').join(', ')}</span>}
        {many('lezioni').length > 0 && <span>Lezioni insolite: {many('lezioni').join(', ')}</span>}
      </div>
    </a>
  )
}
