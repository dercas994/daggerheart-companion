import { useMemo, useState } from 'react'
import type { GameSession, Member, SessionVote } from '../lib/types'
import { useLiveList } from '../lib/liveList'
import { useApp } from '../App'
import { whenShort } from './Bell'
import { useToast } from './ui'
import { CalendarLink } from './CalendarLink'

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

/** File .ics per aggiungere la sessione al calendario del telefono o del computer. */
function downloadIcs(s: GameSession, title: string) {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const start = new Date(s.starts_at), end = new Date(start.getTime() + 4 * 3600e3)
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GdR Companion//IT', 'BEGIN:VEVENT', `UID:${s.id}@gdr-companion`, `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(start)}`, `DTEND:${f(end)}`, `SUMMARY:${title.replace(/[,;]/g, ' ')}`, `URL:${location.origin}${location.pathname}#/c/${s.campaign_id}`,
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Si gioca tra due ore', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  a.download = 'sessione.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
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
  const [plan, setPlan] = useState(false)

  const sessions = list.items
  const confirmed = sessions.find(s => s.confirmed && Date.parse(s.starts_at) > Date.now() - 6 * 3600e3)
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
  function propose() {
    if (!picked) return
    const [h, m] = hour.split(':').map(Number)
    const d = new Date(picked); d.setHours(h || 21, m || 0, 0, 0)
    if (d.getTime() < Date.now()) return toast({ text: 'Quella data è già passata.', tone: 'error' })
    localStorage.setItem(LAST_TIME, hour)
    run(() => be.proposeSession(campaignId, d.toISOString()), 'Data proposta: i giocatori ricevono l’avviso').then(() => setPicked(null))
  }
  const vote = (s: GameSession, v: SessionVote) => {
    const mine = s.votes.find(x => x.user_id === user.id)?.vote
    run(() => be.voteSession(s.id, mine === v ? null : v))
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
  const showCal = isGm ? plan || (!confirmed && !proposals.length) : !confirmed && proposals.length > 0

  if (list.loading) return null

  return (
    <>
    <section className={`next-session panel ${confirmed ? 'set' : ''}`} aria-label="Prossima sessione">
      <div className="ns-head">
        <h2>Prossima sessione</h2>
        {isGm && confirmed && !plan && <button className="btn-link" onClick={() => setPlan(true)}>Cambia data</button>}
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
            <button className="btn btn-ghost small" onClick={() => downloadIcs(confirmed, campaignName)}>Aggiungi al calendario</button>
            {isGm && <button className="btn btn-ghost small danger-text" disabled={busy} onClick={() => { if (confirm('Annullare la sessione? I giocatori ricevono un avviso.')) run(() => be.deleteSession(confirmed.id), 'Sessione annullata') }}>Annulla la sessione</button>}
          </div>
        </div>
      )}

      {proposals.length > 0 && (
        <div className="ns-props">
          {!confirmed && <p className="hint">{isGm ? 'Le date che hai proposto. Quando hai abbastanza risposte, conferma quella giusta.' : 'Il master ha proposto queste date: dicci se ci sei.'}</p>}
          {proposals.map(s => (
            <article key={s.id} className={`ns-prop ${best?.id === s.id ? 'best' : ''}`}>
              <div className="ns-prop-head">
                <b>{longDate(s.starts_at)}, {time(s.starts_at)}</b>
                {best?.id === s.id && <span className="ns-best">la più comoda</span>}
              </div>
              <Votes s={s} />
              {isGm && (
                <div className="btn-row">
                  <button className="btn btn-primary small" disabled={busy} onClick={() => run(() => be.confirmSession(s), `Confermata: si gioca ${whenShort(s.starts_at)}`).then(() => setPlan(false))}>Conferma questa</button>
                  <button className="btn btn-ghost small" disabled={busy} onClick={() => run(() => be.deleteSession(s.id))}>Togli</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {isGm && !showCal && !confirmed && <button className="btn btn-ghost small" onClick={() => setPlan(true)}>Proponi un’altra data</button>}

      {showCal && (
        <div className="ns-cal">
          {isGm && <p className="hint">{confirmed ? 'Scegli il giorno nuovo: la data confermata resta finché non ne confermi un’altra.' : 'Tocca un giorno per proporlo. Puoi proporne più di uno e far scegliere ai giocatori.'}</p>}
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
                <button key={i} type="button" role="gridcell" disabled={past || !isGm}
                  className={`ns-day ${isConf ? 'conf' : ''} ${isProp ? 'prop' : ''} ${sel ? 'sel' : ''} ${dayKey(d) === dayKey(today) ? 'today' : ''}`}
                  aria-label={`${d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}${isConf ? ', sessione confermata' : isProp ? ', data proposta' : ''}`}
                  onClick={() => setPicked(sel ? null : d)}>{i + 1}</button>
              )
            })}
          </div>
          {isGm && picked && (
            <div className="ns-pick">
              <span>{picked.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })} alle</span>
              <input type="time" value={hour} onChange={e => setHour(e.target.value)} aria-label="Ora" />
              <button className="btn btn-primary small" disabled={busy} onClick={propose}>Proponi</button>
            </div>
          )}
          {isGm && plan && <button className="btn-link" onClick={() => { setPlan(false); setPicked(null) }}>Chiudi il calendario</button>}
        </div>
      )}
      {!isGm && !confirmed && !proposals.length && <p className="empty">Il master non ha ancora proposto date. Quando lo fa, ti arriva un avviso nella campanella e qui rispondi se ci sei.</p>}
    </section>
    <CalendarLink />
    </>
  )
}
