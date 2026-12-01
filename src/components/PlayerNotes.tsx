import { useEffect, useMemo, useRef, useState } from 'react'
import type { Backend, Member, PlayerNote, PlayerNoteKind } from '../lib/types'
import { Spinner, useToast } from './ui'

export const PNOTE_KIND: Record<PlayerNoteKind, { name: string; many: string; title: string; body: string }> = {
  nota: { name: 'Nota', many: 'Note', title: 'Cose da ricordare', body: 'Quello che vuoi: com’è andata la sessione, cosa ha detto il master, idee per il tuo personaggio…' },
  persona: { name: 'Persona', many: 'Persone', title: 'Mastro Orsolo, il locandiere', body: 'Chi è, dove l’avete incontrato, cosa vi ha detto, se vi fidate.' },
  luogo: { name: 'Luogo', many: 'Luoghi', title: 'La Locanda del Corvo Zoppo', body: 'Dov’è, cosa c’è, cosa ci è successo.' },
  indizio: { name: 'Indizio', many: 'Indizi', title: 'Il simbolo nella cenere', body: 'Cosa avete trovato, dove, e cosa potrebbe significare.' },
  obiettivo: { name: 'Obiettivo', many: 'Obiettivi', title: 'Ritrovare mia sorella', body: 'Cosa vuoi ottenere, perché, e il prossimo passo.' },
}
const KINDS = Object.keys(PNOTE_KIND) as PlayerNoteKind[]
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const err = (e: unknown) => (e instanceof Error ? e.message : String(e))
type Filter = PlayerNoteKind | 'tutti' | 'miei' | 'condivisi'

/** Appunti dei giocatori: privati, oppure condivisi con il tavolo. Si salvano da soli mentre scrivi. */
export function PlayerNotes({ be, campaignId, me, members }: { be: Backend; campaignId: string; me: string; members: Member[] }) {
  const toast = useToast()
  const [notes, setNotes] = useState<PlayerNote[] | null>(null)
  const [filter, setFilter] = useState<Filter>('tutti')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => { be.listPlayerNotes(campaignId).then(setNotes).catch(e => { toast({ text: err(e), tone: 'error' }); setNotes([]) }) }, [be, campaignId])

  const list = useMemo(() => {
    if (!notes) return []
    const n = norm(q.trim())
    return notes
      .filter(x => filter === 'tutti' || (filter === 'miei' ? x.user_id === me : filter === 'condivisi' ? x.shared : x.kind === filter))
      .filter(x => !n || norm(`${x.title} ${x.body}`).includes(n))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  }, [notes, filter, q, me])

  async function add(kind: PlayerNoteKind) {
    try {
      const n = await be.savePlayerNote(campaignId, { kind, title: '', body: '' })
      setNotes(xs => [n, ...(xs ?? [])])
      setOpen(n.id)
      setFilter(f => (f === 'tutti' || f === 'miei' || f === kind ? f : 'tutti'))
    } catch (e) { toast({ text: err(e), tone: 'error' }) }
  }
  const update = (n: PlayerNote) => setNotes(xs => (xs ?? []).map(x => (x.id === n.id ? n : x)))
  async function remove(n: PlayerNote) {
    if (!confirm(`Eliminare “${n.title || PNOTE_KIND[n.kind].name}”?`)) return
    try { await be.deletePlayerNote(n.id); setNotes(xs => (xs ?? []).filter(x => x.id !== n.id)); setOpen(null) }
    catch (e) { toast({ text: err(e), tone: 'error' }) }
  }

  if (!notes) return <Spinner />
  const count = (f: Filter) => notes.filter(x => f === 'tutti' || (f === 'miei' ? x.user_id === me : f === 'condivisi' ? x.shared : x.kind === f)).length
  return (
    <div className="gm-notes player-notes">
      <div className="section-head">
        <h2>I tuoi appunti <small>privati, a meno che non li condividi</small></h2>
      </div>
      <div className="gn-add" role="group" aria-label="Nuovo appunto">
        {KINDS.map(k => <button key={k} type="button" className="btn btn-ghost small" onClick={() => add(k)}>+ {PNOTE_KIND[k].name}</button>)}
      </div>
      {notes.length > 0 && (
        <div className="gn-tools">
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cerca negli appunti" aria-label="Cerca negli appunti" />
          <div className="chip-grid">
            {(['tutti', 'miei', 'condivisi', ...KINDS] as const).map(k => (
              <button key={k} type="button" className={`chip ${filter === k ? 'sel' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                {k === 'tutti' ? 'Tutti' : k === 'miei' ? 'Miei' : k === 'condivisi' ? 'Condivisi' : PNOTE_KIND[k].many}
                <span className="chip-n">{count(k)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {notes.length === 0 && <p className="empty">Ancora nessun appunto. Segnati chi avete incontrato, gli indizi, i luoghi, cosa vuole il tuo personaggio. Li vedi solo tu, finché non scegli di condividerli con il tavolo.</p>}
      {notes.length > 0 && list.length === 0 && <p className="empty">Nessun appunto con questi filtri.</p>}
      <div className="gn-list">
        {list.map(n => n.user_id === me && open === n.id
          ? <PlayerNoteEditor key={n.id} be={be} campaignId={campaignId} note={n} onChange={update} onClose={() => setOpen(null)} onDelete={() => remove(n)} />
          : <NoteCard key={n.id} n={n} author={n.user_id === me ? null : nameOf(members, n.user_id)} onOpen={n.user_id === me ? () => setOpen(n.id) : undefined} />)}
      </div>
    </div>
  )
}

/** Per il master: gli appunti che i giocatori hanno condiviso con il tavolo (in sola lettura). */
export function SharedPlayerNotes({ be, campaignId, me, members }: { be: Backend; campaignId: string; me: string; members: Member[] }) {
  const [notes, setNotes] = useState<PlayerNote[]>([])
  useEffect(() => { be.listPlayerNotes(campaignId).then(x => setNotes(x.filter(n => n.shared && n.user_id !== me))).catch(() => {}) }, [be, campaignId, me])
  if (!notes.length) return null
  return (
    <section className="gm-notes shared-notes">
      <div className="section-head"><h2>Dai giocatori <small>appunti che hanno condiviso con il tavolo</small></h2></div>
      <div className="gn-list">{notes.map(n => <NoteCard key={n.id} n={n} author={nameOf(members, n.user_id)} />)}</div>
    </section>
  )
}

const nameOf = (members: Member[], id: string) => members.find(m => m.user_id === id)?.display_name || 'Un giocatore'

/** Scheda di un appunto: si apre se è tuo; quelli degli altri si espandono per leggerli. */
function NoteCard({ n, author, onOpen }: { n: PlayerNote; author: string | null; onOpen?: () => void }) {
  const [more, setMore] = useState(false)
  const long = n.body.length > 160
  const head = (
    <span className="gn-kind">
      {PNOTE_KIND[n.kind].name}
      {author ? ` · di ${author}` : n.shared ? ' · condiviso' : ''}
    </span>
  )
  if (onOpen) return (
    <button type="button" className={`gn-card pk-${n.kind} ${n.shared ? 'shared' : ''}`} onClick={onOpen}>
      {head}
      <b>{n.title || <em>Senza titolo</em>}</b>
      {n.body && <span className="gn-snip">{n.body.slice(0, 140)}{n.body.length > 140 ? '…' : ''}</span>}
    </button>
  )
  return (
    <article className={`gn-card pk-${n.kind} shared other`}>
      {head}
      <b>{n.title || <em>Senza titolo</em>}</b>
      {n.body && <span className="gn-snip">{more || !long ? n.body : n.body.slice(0, 160) + '…'}</span>}
      {long && <button type="button" className="btn-link" onClick={() => setMore(m => !m)}>{more ? 'Meno' : 'Leggi tutto'}</button>}
    </article>
  )
}

function PlayerNoteEditor({ be, campaignId, note, onChange, onClose, onDelete }: {
  be: Backend; campaignId: string; note: PlayerNote; onChange: (n: PlayerNote) => void; onClose: () => void; onDelete: () => void
}) {
  const toast = useToast()
  const [n, setN] = useState(note)
  const [state, setState] = useState<'saved' | 'dirty' | 'saving'>('saved')
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const latest = useRef(n)
  latest.current = n
  const area = useRef<HTMLTextAreaElement>(null)

  async function flush() {
    clearTimeout(timer.current)
    const x = latest.current
    setState('saving')
    try {
      const saved = await be.savePlayerNote(campaignId, { id: x.id, kind: x.kind, title: x.title, body: x.body, shared: x.shared })
      onChange(saved)
      setState(s => (latest.current === x ? 'saved' : s))
    } catch (e) { setState('dirty'); toast({ text: err(e), tone: 'error' }) }
  }
  function edit(p: Partial<PlayerNote>, now = false) {
    setN(x => ({ ...x, ...p }))
    setState('dirty')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, now ? 0 : 900)
  }
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); flush() } }, [])
  useEffect(() => { const a = area.current; if (a) { a.style.height = 'auto'; a.style.height = Math.max(180, a.scrollHeight + 4) + 'px' } }, [n.body])

  const k = PNOTE_KIND[n.kind]
  return (
    <article className={`gn-editor pk-${n.kind}`}>
      <div className="gn-ed-head">
        <select value={n.kind} onChange={e => edit({ kind: e.target.value as PlayerNoteKind }, true)} aria-label="Tipo di appunto">
          {KINDS.map(x => <option key={x} value={x}>{PNOTE_KIND[x].name}</option>)}
        </select>
        <label className="toggle small"><input type="checkbox" checked={n.shared} onChange={e => { edit({ shared: e.target.checked }, true); toast({ text: e.target.checked ? 'Ora lo vede tutto il tavolo' : 'Ora lo vedi solo tu' }) }} /> Condividi con il tavolo</label>
        <span className={`gn-state ${state}`} aria-live="polite">{state === 'saved' ? 'Salvato' : state === 'saving' ? 'Salvataggio…' : 'Modificato'}</span>
      </div>
      <input className="gn-title" value={n.title} maxLength={120} placeholder={k.title} onChange={e => edit({ title: e.target.value })} autoFocus={!n.title} aria-label="Titolo" />
      <textarea ref={area} className="gn-body" value={n.body} maxLength={20000} placeholder={k.body} onChange={e => edit({ body: e.target.value })} aria-label="Testo" />
      <div className="btn-row">
        <button className="btn btn-primary small" onClick={async () => { await flush(); onClose() }}>Chiudi</button>
        <button className="btn btn-danger small" onClick={onDelete}>Elimina</button>
      </div>
    </article>
  )
}
