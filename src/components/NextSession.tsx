import { useMemo, useState } from 'react'
import type { GameSession, Member, SessionVote } from '../lib/types'
import { useLiveList } from '../lib/liveList'
import { useApp } from '../App'
import { whenShort } from './Bell'
import { useToast } from './ui'

const DOW = ['L', 'M', 'M', 'G', 'V', 'S', 'D']
const VOTE: Record<SessionVote, string> = { si: 'Ci sono', forse: 'Forse', no: 'Non ci sono' }
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const longDate = (iso: string) => new Date(iso).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
const time = (iso: string) => new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
const err = (e: unknown) => (e instanceof Error ? e.message : String(e))
const LAST_TIME = 'gc:session-time'

function relative(iso: string) {
  const ms = Date.parse(iso) - Date.now()
  if (ms < 0) return ms > -6 * 3600e3 ? 'in corso' : 'passata'
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const d = Math.round((day(new Date(iso)) - day(new Date())) / 864e5)
  return d === 0 ? 'oggi' : d === 1 ? 'domani' : `tra ${d} giorni`
}

/**
 * Prossima sessione: il master tocca un giorno sul calendarietto e propone la data,
 * i giocatori rispondono ci sono / forse / no, il master conferma quella giusta.
 */
export function NextSession({ campaignId, campaignName, isGm, members }: { campaignId: string; campaignName: string; isGm: boolean; members: Member[] }) {
  const { be, user } = useApp()
  const toast = useToast()
  const list = useLiveList<GameSession>(be, campaignId, id => be.listSessions(id), 'onSessions', 120000)
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [picked, setPicked] = useState<Date | null>(null)
  const [hour, setHour] = useState(() => localStorage.getItem(LAST_TIME) || '21:00')
  const [busy, setBusy] = useState(false)

  const sessions = list.items
  // si possono fissare più sessioni: la prima in arrivo è in evidenza, le altre sotto
  const fixed = sessions.filter(s => s.confirmed && Date.parse(s.starts_at) > Date.now() - 6 * 3600e3)
  const confirmed = fixed[0]
  const proposals = sessions.filter(s => !s.confirmed)
  const players = members.filter(m => m.role === 'player')
  const name = (id: string) => members.find(m => m.user_id === id)?.display_name ?? 'Qualcuno'
  const byDay = useMemo(() => {
    const m = new Map<string, GameSession[]>()
    for (const s of sessions) { const k = dayKey(new Date(s.starts_at)); m.set(k, [...(m.get(k) ?? []), s]) }
    return m
  }, [sessions])
  const score = (s: GameSession) => s.votes.filter(v => v.vote === 'si').length * 2 + s.votes.filter(v => v.vote === 'forse').length - s.votes.filter(v => v.vote === 'no').length * 2
  const best = proposals.length > 1 ? [...proposals].sort((a, b) => score(b) - score(a))[0] : null

  async function run(f: () => Promise<unknown>, ok?: string) {
    setBusy(true)
    try { await f(); if (ok) toast({ text: ok }); list.reload() } catch (e) { toast({ text: err(e), tone: 'error' }) } finally { setBusy(false) }
  }
  function propose(fix = false) {
    if (!picked) return
    const [h, m] = hour.split(':').map(Number)
    const d = new Date(picked); d.setHours(h || 21, m || 0, 0, 0)
    if (d.getTime() < Date.now()) return toast({ text: 'Quella data è già passata.', tone: 'error' })
    localStorage.setItem(LAST_TIME, hour)
    run(() => fix ? be.fixSession(campaignId, d.toISOString()) : be.proposeSession(campaignId, d.toISOString()),
      fix ? `Fissata: si gioca ${whenShort(d.toISOString())}` : isGm ? 'Data proposta: i giocatori ricevono l’avviso' : 'Data proposta: il master e gli altri ricevono l’avviso').then(() => setPicked(null))
  }
  const vote = (s: GameSession, v: SessionVote) => {
    const mine = s.votes.find(x => x.user_id === user.id)?.vote
    run(async () => {
      const fixed = await be.voteSession(s.id, mine === v ? null : v)
      if (fixed) toast({ text: `Ci sono tutti: si gioca ${whenShort(s.starts_at)}!` })
    })
  }

  const Votes = ({ s }: { s: GameSession }) => {
    const mine = s.votes.find(v => v.user_id === user.id)?.vote
    const waiting = players.filter(p => !s.votes.some(v => v.user_id === p.user_id))
    return (
      <>
        <div className="ns-votes">
          {(['si', 'forse', 'no'] as const).map(v => {
            const who = s.votes.filter(x => x.vote === v)
            return who.length ? <span key={v} className={`ns-who ${v}`}><b>{VOTE[v]}</b> {who.map(x => name(x.user_id)).join(', ')}</span> : null
          })}
          {waiting.length > 0 && <span className="ns-who wait"><b>Non ha risposto</b> {waiting.map(p => p.display_name).join(', ')}</span>}
        </div>
        {!isGm && (
          <div className="ns-mine" role="group" aria-label="Ci sei?">
            {(['si', 'forse', 'no'] as const).map(v => (
              <button key={v} type="button" disabled={busy} className={`chip ${mine === v ? `sel ${v === 'si' ? 'hope' : ''}` : ''} v-${v}`} aria-pressed={mine === v} onClick={() => vote(s, v)}>{VOTE[v]}</button>
            ))}
          </div>
        )}
      </>
    )
  }

  // calendarietto del mese
  const first = (month.getDay() + 6) % 7
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1)
  const gmId = members.find(m => m.role === 'gm')?.user_id
  const byPlayer = (s: GameSession) => !!s.proposed_by && s.proposed_by !== gmId

  if (list.loading) return null

  return (
    <>
    <section className={`next-session panel ${confirmed ? 'set' : ''}`} aria-label="Prossima sessione">
      <div className="ns-head">
        <h2>{fixed.length > 1 ? 'Prossime sessioni' : 'Prossima sessione'}</h2>
      </div>

      {confirmed && (
        <div className="ns-set">
          <div className="ns-date">
            <span className="ns-rel">{relative(confirmed.starts_at)}</span>
            <b>{longDate(confirmed.starts_at)}</b>
            <span>alle {time(confirmed.starts_at)}</span>
          </div>
          <Votes s={confirmed} />
          <div className="btn-row">
            {isGm && <button className="btn btn-ghost small danger-text" disabled={busy} onClick={() => { if (confirm('Annullare la sessione? I giocatori ricevono un avviso.')) run(() => be.deleteSession(confirmed.id), 'Sessione annullata') }}>Annulla la sessione</button>}
          </div>
        </div>
      )}

      {fixed.length > 1 && (
        <div className="ns-more">
          <p className="field-title">Poi si gioca</p>
          {fixed.slice(1).map(s => {
            const yes = s.votes.filter(v => v.vote === 'si').length, no = s.votes.filter(v => v.vote === 'no').length
            const mine = s.votes.find(v => v.user_id === user.id)?.vote
            return (
              <article key={s.id} className="ns-row">
                <div className="ns-row-date"><b>{longDate(s.starts_at)}</b><span>alle {time(s.starts_at)} · {relative(s.starts_at)}</span></div>
                <span className="ns-row-votes">{yes} ci {yes === 1 ? 'è' : 'sono'}{no ? `, ${no} no` : ''}</span>
                {!isGm && (
                  <div className="ns-mine" role="group" aria-label="Ci sei?">
                    {(['si', 'forse', 'no'] as const).map(v => <button key={v} type="button" disabled={busy} className={`chip ${mine === v ? `sel ${v === 'si' ? 'hope' : ''}` : ''} v-${v}`} aria-pressed={mine === v} onClick={() => vote(s, v)}>{VOTE[v]}</button>)}
                  </div>
                )}
                {isGm && <button className="btn btn-ghost small danger-text" disabled={busy} onClick={() => { if (confirm('Annullare questa sessione? I giocatori ricevono un avviso.')) run(() => be.deleteSession(s.id), 'Sessione annullata') }}>Annulla</button>}
              </article>
            )
          })}
        </div>
      )}

      {proposals.length > 0 && (
        <div className="ns-props">
          <p className="hint">{isGm ? 'Quando hai abbastanza risposte, conferma la data giusta: le altre proposte spariscono. Se a una tua data rispondono tutti «Ci sono», si fissa da sola.' : 'Date proposte: dicci se ci sei. Se tutti rispondono «Ci sono» a una data del master, si fissa da sola.'}</p>
          {proposals.map(s => (
            <article key={s.id} className={`ns-prop ${best?.id === s.id ? 'best' : ''}`}>
              <div className="ns-prop-head">
                <b>{longDate(s.starts_at)}, {time(s.starts_at)}</b>
                {best?.id === s.id && <span className="ns-best">la più comoda</span>}
              </div>
              {byPlayer(s) && <p className="ns-by">proposta da {s.proposed_by === user.id ? 'te' : name(s.proposed_by!)}</p>}
              <Votes s={s} />
              {isGm && (
                <div className="btn-row">
                  <button className="btn btn-primary small" disabled={busy} onClick={() => run(() => be.confirmSession(s), `Confermata: si gioca ${whenShort(s.starts_at)}`)}>Conferma questa</button>
                  <button className="btn btn-ghost small" disabled={busy} onClick={() => run(() => be.deleteSession(s.id))}>Togli</button>
                </div>
              )}
              {!isGm && s.proposed_by === user.id && (
                <div className="btn-row">
                  <button className="btn btn-ghost small" disabled={busy} onClick={() => run(() => be.deleteSession(s.id), 'Proposta ritirata')}>Ritira la proposta</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {(
        <div className="ns-cal">
          <p className="hint">{isGm ? <>Tocca un giorno: puoi <b>proporlo</b> e far rispondere i giocatori, oppure <b>fissarlo</b> subito. Puoi fissare anche più sessioni.</> : <>Tocca un giorno libero per <b>proporlo</b>: il master e gli altri ricevono l’avviso e rispondono se ci sono.</>}</p>
          <div className="ns-cal-head">
            <button type="button" className="icon-btn" aria-label="Mese precedente" disabled={month <= thisMonth} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
            <b>{month.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</b>
            <button type="button" className="icon-btn" aria-label="Mese successivo" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
          </div>
          <div className="ns-grid" role="grid">
            {DOW.map((d, i) => <span key={i} className="ns-dow" aria-hidden="true">{d}</span>)}
            {Array.from({ length: first }, (_, i) => <span key={'e' + i} />)}
            {Array.from({ length: days }, (_, i) => {
              const d = new Date(month.getFullYear(), month.getMonth(), i + 1)
              const here = byDay.get(dayKey(d)) ?? []
              const past = d < today
              const isConf = here.some(s => s.confirmed), isProp = here.some(s => !s.confirmed)
              const sel = picked && dayKey(picked) === dayKey(d)
              return (
                <button key={i} type="button" role="gridcell" disabled={past}
                  className={`ns-day ${isConf ? 'conf' : ''} ${isProp ? 'prop' : ''} ${sel ? 'sel' : ''} ${dayKey(d) === dayKey(today) ? 'today' : ''}`}
                  aria-label={`${d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}${isConf ? ', sessione confermata' : isProp ? ', data proposta' : ''}`}
                  onClick={() => setPicked(sel ? null : d)}>{i + 1}</button>
              )
            })}
          </div>
          {picked && (
            <div className="ns-pick">
              <span>{picked.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })} alle</span>
              <input type="time" value={hour} onChange={e => setHour(e.target.value)} aria-label="Ora" />
              <button className={`btn ${isGm ? "btn-ghost" : "btn-primary"} small`} disabled={busy} onClick={() => propose(false)}>Proponi</button>
              {isGm && <button className="btn btn-primary small" disabled={busy} onClick={() => propose(true)}>Fissa</button>}
            </div>
          )}
        </div>
      )}
      {!isGm && !confirmed && !proposals.length && <p className="empty">Nessuna data ancora. Proponine una dal calendario, oppure aspetta il master: ti arriva un avviso nella campanella.</p>}
    </section>
    <p className="hint ns-cal-hint">Vuoi le sessioni confermate nel calendario del telefono? Collegalo una volta dal tuo Account (l’icona in alto a destra): vale per tutte le campagne.</p>
    </>
  )
}
