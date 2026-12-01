import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { Handout, Member } from '../lib/types'
import { useLiveList } from '../lib/liveList'
import { prepareImage } from '../lib/image'
import { useApp } from '../App'
import { Sheet, Spinner, useToast } from './ui'

const err = (e: unknown) => (e instanceof Error ? e.message : String(e))
const when = (iso: string) => new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function useHandouts(campaignId: string) {
  const { be } = useApp()
  return useLiveList<Handout>(be, campaignId, id => be.listHandouts(id), 'onHandouts', 60000)
}

/** A chi è arrivato: "tutto il tavolo", "Giulia e Marco", "visibile a tutti". */
function audience(h: Handout, members: Member[], me?: string) {
  if (!h.sent_at) return 'Bozza, non ancora mandato'
  if (h.revealed) return 'Visibile a tutto il tavolo'
  if (!h.recipients.length) return 'Per tutto il tavolo'
  const names = h.recipients.map(id => (id === me ? 'te' : members.find(m => m.user_id === id)?.display_name ?? 'un giocatore'))
  if (names.length === 1 && names[0] === 'te') return 'Solo per te'
  return 'Per ' + (names.length > 1 ? names.slice(0, -1).join(', ') + ' e ' + names[names.length - 1] : names[0])
}

/* ---------------------------------------------------------------- scheda Materiali */

export function HandoutsTab({ campaignId, isGm, members }: { campaignId: string; isGm: boolean; members: Member[] }) {
  const { be, user } = useApp()
  const toast = useToast()
  const list = useHandouts(campaignId)
  const [editing, setEditing] = useState<Handout | 'new' | null>(null)
  const [viewing, setViewing] = useState<Handout | null>(null)

  async function act(h: Handout, p: Partial<Handout>, msg: string) {
    try { await be.saveHandout(campaignId, { id: h.id, ...p }); toast({ text: msg }); list.reload() }
    catch (e) { toast({ text: err(e), tone: 'error' }) }
  }
  async function remove(h: Handout) {
    if (!confirm(`Eliminare “${h.title || 'Senza titolo'}”? Sparisce anche ai giocatori che l’hanno ricevuto.`)) return
    try { await be.deleteHandout(h); list.reload(); setViewing(null) } catch (e) { toast({ text: err(e), tone: 'error' }) }
  }

  if (list.loading) return <Spinner />
  const items = list.items
  return (
    <div className="handouts">
      <div className="section-head">
        <h2>Materiali {isGm ? <small>lettere, mappe, indizi da mandare ai giocatori</small> : <small>quello che ti ha mandato il master</small>}</h2>
        {isGm && editing === null && <button className="btn btn-hope small" onClick={() => setEditing('new')}>Nuovo materiale</button>}
      </div>
      {isGm && editing !== null && (
        <HandoutEditor key={editing === 'new' ? 'new' : editing.id} campaignId={campaignId} members={members} h={editing === 'new' ? null : editing}
          onDone={() => { setEditing(null); list.reload() }} />
      )}
      {items.length === 0 && editing === null && (isGm
        ? <p className="empty">Qui prepari quello che i giocatori trovano o ricevono: una lettera, una mappa, un ritratto, un indizio. Puoi mandarlo solo ad alcuni e renderlo visibile a tutti quando vuoi.</p>
        : <p className="empty">Ancora niente. Quando il master ti manda una lettera, una mappa o un indizio, compare qui e ti arriva a sorpresa sullo schermo.</p>)}
      <div className="ho-list">
        {items.map(h => (
          <article key={h.id} className={`ho-card ${h.sent_at ? '' : 'draft'} ${h.revealed ? 'revealed' : ''}`}>
            <button type="button" className="ho-open" onClick={() => setViewing(h)}>
              {h.image_url ? <img src={h.image_url} alt="" loading="lazy" /> : <span className="ho-seal" aria-hidden="true" />}
              <span className="ho-meta">
                <b>{h.title || <em>Senza titolo</em>}</b>
                <span className="ho-aud">{audience(h, members, user.id)}{h.sent_at && ` · ${when(h.sent_at)}`}</span>
                {h.body && <span className="ho-snip">{h.body.slice(0, 110)}{h.body.length > 110 ? '…' : ''}</span>}
              </span>
            </button>
            {isGm && (
              <div className="btn-row ho-actions">
                {!h.sent_at && <button className="btn btn-primary small" onClick={() => act(h, { sent_at: new Date().toISOString() }, 'Mandato')}>Manda</button>}
                {!h.sent_at && <button className="btn btn-ghost small" onClick={() => setEditing(h)}>Modifica</button>}
                {h.sent_at && !h.revealed && h.recipients.length > 0 && <button className="btn btn-ghost small" onClick={() => act(h, { revealed: true }, 'Ora lo vede tutto il tavolo')}>Mostra a tutti</button>}
                {h.sent_at && <button className="btn btn-ghost small" onClick={() => act(h, { sent_at: null, revealed: false }, 'Ritirato: ora è di nuovo una bozza')}>Ritira</button>}
                <button className="btn btn-ghost small danger-text" onClick={() => remove(h)}>Elimina</button>
              </div>
            )}
          </article>
        ))}
      </div>
      <Sheet open={!!viewing} onClose={() => setViewing(null)} title={viewing?.title || 'Materiale'} wide>
        {viewing && <HandoutView h={viewing} />}
      </Sheet>
    </div>
  )
}

function HandoutView({ h }: { h: Handout }) {
  return (
    <div className="ho-view">
      {h.image_url && <a href={h.image_url} target="_blank" rel="noopener"><img src={h.image_url} alt={h.title} /></a>}
      {h.body && <p className="pre">{h.body}</p>}
    </div>
  )
}

function HandoutEditor({ campaignId, members, h, onDone }: { campaignId: string; members: Member[]; h: Handout | null; onDone: () => void }) {
  const { be } = useApp()
  const toast = useToast()
  const [title, setTitle] = useState(h?.title ?? '')
  const [body, setBody] = useState(h?.body ?? '')
  const [image, setImage] = useState<string | null>(h?.image_url ?? null)
  const [to, setTo] = useState<string[]>(h?.recipients ?? [])
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const players = members.filter(m => m.role === 'player')

  async function pick(f: File | undefined) {
    if (!f) return
    setBusy(true)
    try { const blob = await prepareImage(f, 1600, 0.86); setImage(await be.uploadMedia(campaignId, blob, `materiale-${crypto.randomUUID()}.jpg`)) }
    catch (e) { toast({ text: err(e), tone: 'error' }) }
    finally { setBusy(false) }
  }
  async function save(send: boolean) {
    if (!title.trim() && !body.trim() && !image) return toast({ text: 'Scrivi qualcosa o aggiungi un’immagine.', tone: 'error' })
    setBusy(true)
    try {
      await be.saveHandout(campaignId, { id: h?.id, title: title.trim(), body, image_url: image, recipients: to, revealed: false, sent_at: send ? new Date().toISOString() : null })
      toast({ text: send ? (to.length ? `Mandato a ${to.length === 1 ? players.find(p => p.user_id === to[0])?.display_name : `${to.length} giocatori`}` : 'Mandato a tutto il tavolo') : 'Bozza salvata' })
      onDone()
    } catch (e) { toast({ text: err(e), tone: 'error' }) }
    finally { setBusy(false) }
  }

  return (
    <article className="ho-editor panel">
      <input className="gn-title" value={title} maxLength={120} placeholder="La lettera del barone" onChange={e => setTitle(e.target.value)} aria-label="Titolo" autoFocus />
      <textarea className="gn-body" value={body} maxLength={20000} rows={5} placeholder="Il testo che leggeranno i giocatori. Puoi anche lasciarlo vuoto e mandare solo un’immagine." onChange={e => setBody(e.target.value)} aria-label="Testo" />
      <div className="ho-img">
        {image ? <>
          <img src={image} alt="" />
          <button type="button" className="btn btn-ghost small" onClick={() => setImage(null)}>Togli l’immagine</button>
        </> : <button type="button" className="btn btn-ghost small" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Carico…' : 'Aggiungi un’immagine'}</button>}
        <input ref={file} type="file" accept="image/*" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      <p className="field-title">A chi lo mandi</p>
      <div className="chip-grid">
        <button type="button" className={`chip ${to.length === 0 ? 'sel hope' : ''}`} aria-pressed={to.length === 0} onClick={() => setTo([])}>Tutto il tavolo</button>
        {players.map(p => {
          const on = to.includes(p.user_id)
          return <button key={p.user_id} type="button" className={`chip ${on ? 'sel hope' : ''}`} aria-pressed={on}
            onClick={() => setTo(on ? to.filter(x => x !== p.user_id) : [...to, p.user_id])}>{p.display_name}</button>
        })}
      </div>
      {players.length === 0 && <p className="hint">Non ci sono ancora giocatori nella campagna: puoi preparare il materiale come bozza.</p>}
      <div className="btn-row">
        <button className="btn btn-primary" disabled={busy} onClick={() => save(true)}>Manda</button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => save(false)}>Salva come bozza</button>
        <button className="btn btn-ghost" disabled={busy} onClick={onDone}>Annulla</button>
      </div>
    </article>
  )
}

/* ---------------------------------------------------------------- arrivo a sorpresa */

const seenKey = (me: string) => `gc:handouts-seen:${me}`
const loadSeen = (me: string) => { try { return new Set<string>(JSON.parse(localStorage.getItem(seenKey(me)) ?? '[]')) } catch { return new Set<string>() } }
const saveSeen = (me: string, s: Set<string>) => { try { localStorage.setItem(seenKey(me), JSON.stringify([...s].slice(-500))) } catch { /* pazienza */ } }

/** Per i giocatori: quando arriva un materiale nuovo si apre da solo, come una lettera consegnata al tavolo. */
export function HandoutInbox({ campaignId, members, onOpenAll }: { campaignId: string; members: Member[]; onOpenAll: () => void }) {
  const { user } = useApp()
  const list = useHandouts(campaignId)
  const [seen, setSeen] = useState(() => loadSeen(user.id))
  const fresh = useMemo(() => list.items.filter(h => h.sent_at && !seen.has(h.id)).sort((a, b) => a.sent_at!.localeCompare(b.sent_at!)), [list.items, seen])
  const [zoom, setZoom] = useState(false)
  // un tocco salta l'animazione e mostra subito tutto
  const [skip, setSkip] = useState(false)
  const h = fresh[0]
  useEffect(() => { setZoom(false); setSkip(false) }, [h?.id])
  if (!h) return null
  const done = () => { const s = new Set(seen); s.add(h.id); saveSeen(user.id, s); setSeen(s) }
  const lines = h.body ? h.body.split('\n') : []
  // l'inchiostro compare riga per riga, dopo che la pergamena si è aperta e avvicinata
  const ink = (i: number) => ({ '--d': `${2.35 + Math.min(i, 14) * 0.22}s` }) as CSSProperties
  const endAt = 2.35 + Math.min(lines.length + 1, 15) * 0.22
  return createPortal(
    <div className={`ho-arrive-backdrop ${skip ? 'skip' : ''}`} onClick={() => setSkip(true)}>
      <div className="scroll" role="dialog" aria-modal="true" aria-label={h.title || 'Materiale dal master'}>
        <div className="scroll-roll top" aria-hidden="true" />
        <div className="scroll-paper">
          <div className="scroll-inner">
            <span className="ho-kicker ink" style={ink(-1)}>{h.revealed ? 'Ora lo vede tutto il tavolo' : 'Il master ti ha mandato qualcosa'}{fresh.length > 1 ? ` · 1 di ${fresh.length}` : ''}</span>
            <h2 className="ink" style={ink(0)}>{h.title || 'Senza titolo'}</h2>
            <span className="ho-aud ink" style={ink(0)}>{audience(h, members, user.id)}</span>
            {h.image_url && <img className={`ink ${zoom ? 'zoom' : ''}`} style={ink(1)} src={h.image_url} alt="" onClick={e => { e.stopPropagation(); setZoom(z => !z) }} />}
            {lines.length > 0 && <div className="scroll-text">{lines.map((l, i) => <p key={i} className="ink" style={ink(i + 1)}>{l || '\u00a0'}</p>)}</div>}
            <div className="btn-row ink" style={{ '--d': `${endAt}s` } as CSSProperties} onClick={e => e.stopPropagation()}>
              <button className="btn btn-primary" onClick={done} autoFocus>{fresh.length > 1 ? 'Avanti' : 'Tienilo'}</button>
              <button className="btn btn-ghost" onClick={() => { done(); onOpenAll() }}>Vai ai materiali</button>
            </div>
          </div>
        </div>
        <div className="scroll-roll bottom" aria-hidden="true" />
      </div>
    </div>,
    document.body,
  )
}
