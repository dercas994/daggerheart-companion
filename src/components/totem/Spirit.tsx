import { useCallback, useEffect, useRef, useState } from 'react'
import type { Backend, Character } from '../../lib/types'
import { FASI, FINALI, FREQ_LABEL, SCENARI, TOTEMS, totem, tt, type BoardState } from '../../lib/totem'
import { Spinner, useToast } from '../ui'
import { BlurArea, BlurInput } from '../ws/bits'

/** Stato condiviso del tavolo (Tavoletta, fase, finale): lo leggono tutti, lo scrive il master. */
export function useTableState(be: Backend, campaignId: string) {
  const [state, setState] = useState<BoardState>({})
  const ref = useRef<BoardState>({})
  ref.current = state
  useEffect(() => {
    if (!campaignId) return
    let alive = true
    be.getTableState(campaignId).then(d => alive && d && setState(d as BoardState)).catch(() => {})
    const off = be.subscribe(campaignId, { onTableState: d => setState(d as BoardState) })
    return () => { alive = false; off() }
  }, [be, campaignId])
  const save = useCallback(async (p: Partial<BoardState>) => {
    const next = { ...ref.current, ...p }
    setState(next)
    await be.saveTableState(campaignId, next as Record<string, unknown>)
  }, [be, campaignId])
  return { state, save }
}

interface Knot { text: string; owner: string; solved: boolean; hint: string }
interface Presence { id: string; ref: string; name: string; notes: string }
interface SpiritData { scenario: string; epoca: string; luogo: string; eventi: string; totem: string; used: Record<string, boolean>; knots: Knot[]; notes: string; presences: Presence[] }
interface DictEntry { id: string; name: string; totems: string[]; text: string }
const blank = (): SpiritData => ({ scenario: 'case', epoca: '', luogo: '', eventi: '', totem: 'lupo', used: {}, knots: [0, 1, 2].map(() => ({ text: '', owner: '', solved: false, hint: '' })), notes: '', presences: [] })

const fits = (e: DictEntry, totemId: string) => e.totems.includes('tutti') || e.totems.includes(totemId)

/** Strumenti dello Spirito: scenario, Totem e poteri, fasi, Nodi, Tavoletta e finale. */
export function SpiritTab({ be, campaignId, characters, patchCharacter, table }: {
  be: Backend; campaignId: string; characters: Character[]; patchCharacter: (id: string, p: Partial<Character>) => Promise<void>
  table: ReturnType<typeof useTableState>
}) {
  const toast = useToast()
  const [d, setD] = useState<SpiritData | null>(null)
  const ref = useRef<SpiritData | null>(null)
  ref.current = d
  const [say, setSay] = useState('')
  const [dict, setDict] = useState<DictEntry[]>([])
  const [openDict, setOpenDict] = useState<string | null>(null)
  useEffect(() => { be.listGameContent('totem', 'spirit').then(r => setDict(r.map(x => ({ ...x.data, id: x.id })))).catch(() => {}) }, [be])
  useEffect(() => { be.getWsGm(campaignId).then(x => setD({ ...blank(), ...((x ?? {}) as Partial<SpiritData>) })).catch(() => setD(blank())) }, [be, campaignId])
  const set = useCallback((p: Partial<SpiritData>) => {
    const next = { ...(ref.current ?? blank()), ...p }
    setD(next)
    be.saveWsGm(campaignId, next as unknown as Record<string, unknown>).catch(e => toast({ text: e.message, tone: 'error' }))
  }, [be, campaignId, toast])
  if (!d) return <Spinner />

  const t = totem(d.totem)!
  const fase = table.state.fase ?? 1
  const solved = d.knots.filter(k => k.solved).length
  const speak = (text: string) => {
    if (!text.trim()) return
    table.save({ msg: { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: text.trim(), at: new Date().toISOString() } }).catch(e => toast({ text: e.message, tone: 'error' }))
    setSay('')
  }
  async function giveKnot(i: number, owner: string) {
    const prev = d!.knots[i].owner
    set({ knots: d!.knots.map((k, j) => (j === i ? { ...k, owner } : k)) })
    const label = d!.knots[i].text || `Nodo ${i + 1}`
    for (const c of characters) {
      const s = tt(c)
      const has = s.nodi.includes(label)
      if (c.id === owner && !has) await patchCharacter(c.id, { data: { ...(c.data as object), nodi: [...s.nodi, label] } as Character['data'] }).catch(() => {})
      if (c.id === prev && c.id !== owner && has) await patchCharacter(c.id, { data: { ...(c.data as object), nodi: s.nodi.filter(n => n !== label) } as Character['data'] }).catch(() => {})
    }
    // il primo Nodo trovato apre la Fase di Contatto
    if (owner && fase === 1) table.save({ fase: 2 }).catch(() => {})
  }

  return (
    <div className="tt-spirit">
      <section className="panel">
        <h2>La Tavoletta</h2>
        <form className="tt-say" onSubmit={e => { e.preventDefault(); speak(say) }}>
          <input value={say} onChange={e => setSay(e.target.value)} maxLength={40} placeholder="Cosa risponde lo Spirito?" aria-label="Messaggio dello Spirito" />
          <button className="btn btn-primary small" disabled={!say.trim()}>Muovi la planchette</button>
        </form>
        <div className="btn-row">
          <button className="btn btn-ghost small" onClick={() => speak('SI')}>Sì</button>
          <button className="btn btn-ghost small" onClick={() => speak('NO')}>No</button>
          <button className="btn btn-ghost small" onClick={() => speak('ADDIO')}>Arrivederci</button>
        </div>
        <h3>Timer dello Spirito</h3>
        <div className="btn-row">
          {table.state.timer == null
            ? <button className="btn btn-ghost small" onClick={() => table.save({ timer: 9 })}>Avvia da 9</button>
            : <>
              <button className="btn btn-primary small" disabled={table.state.timer <= 0} onClick={() => table.save({ timer: Math.max(0, (table.state.timer ?? 1) - 1) })}>Scendi a {Math.max(0, (table.state.timer ?? 1) - 1)}</button>
              <button className="btn btn-ghost small" onClick={() => table.save({ timer: null })}>Ferma</button>
            </>}
        </div>
        <p className="hint">Nella Catarsi la planchette scandisce il tempo che resta prima che lo Spirito fugga o colpisca.</p>
      </section>

      <section className="panel">
        <h2>Fase</h2>
        <div className="tt-fasi">
          {FASI.map(f => (
            <button key={f.id} type="button" className={`tt-fase ${fase === f.id ? 'sel' : ''} ${fase > f.id ? 'done' : ''}`} aria-pressed={fase === f.id} onClick={() => table.save({ fase: f.id })}>
              <b>{f.id}. {f.name}</b><small>{f.text}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Lo Spirito</h2>
        <div className="two-col">
          <label className="field"><span>Scenario</span>
            <select value={d.scenario} onChange={e => set({ scenario: e.target.value })}>{SCENARI.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </label>
          <label className="field"><span>Totem</span>
            <select value={d.totem} onChange={e => set({ totem: e.target.value, used: {} })}>{TOTEMS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </label>
        </div>
        <p className="tt-note">{SCENARI.find(s => s.id === d.scenario)?.text}</p>
        <div className="two-col">
          <label className="field"><span>Epoca e luogo</span><BlurInput value={d.epoca} placeholder="Londra, 1888" onCommit={v => set({ epoca: v })} /></label>
          <label className="field"><span>Luogo Infestato</span><BlurInput value={d.luogo} placeholder="Un motel sulle Montagne Rocciose" onCommit={v => set({ luogo: v })} /></label>
        </div>
        <label className="field"><span>Cosa sta succedendo</span><BlurArea rows={2} value={d.eventi} placeholder="Sparizioni, segni sui muri, urla nella notte" onCommit={v => set({ eventi: v })} /></label>
        <div className="tt-totem-card">
          <h3>{t.name}</h3>
          <p className="tt-note">{t.nature}</p>
          <p className="tt-note"><b>Nodi tipici.</b> {t.knots}</p>
          <ul className="tt-powers">
            {t.powers.map(p => {
              const k = p.freq === 'fase' ? `${p.id}@${fase}` : p.id
              const used = !!d.used[k]
              return (
                <li key={p.id} className={used ? 'used' : ''}>
                  <div><b>{p.name}</b> <small>{FREQ_LABEL[p.freq]}</small><p>{p.text}</p></div>
                  {p.freq !== 'sempre' && <label className="toggle small"><input type="checkbox" checked={used} onChange={e => set({ used: { ...d.used, [k]: e.target.checked } })} /> Usato</label>}
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="panel tt-knots">
        <div className="section-head"><h2>I tre Nodi</h2><span className="tt-solved">{solved} sciolti</span></div>
        {d.knots.map((k, i) => (
          <div key={i} className={`tt-knot ${k.solved ? 'solved' : ''} ${k.owner ? 'found' : ''}`}>
            <span className="tt-knot-n" aria-hidden="true">{i + 1}</span>
            <div className="tt-knot-body">
              <BlurInput value={k.text} placeholder={['Il bracciale tra le ossa', 'La data dell’anniversario', 'I corpi delle altre vittime'][i]} aria-label={`Nodo ${i + 1}`}
                onCommit={v => set({ knots: d.knots.map((x, j) => (j === i ? { ...x, text: v } : x)) })} />
              <BlurInput value={k.hint} placeholder="Come si scioglie (solo per te)" aria-label={`Come si scioglie il Nodo ${i + 1}`}
                onCommit={v => set({ knots: d.knots.map((x, j) => (j === i ? { ...x, hint: v } : x)) })} />
              <div className="ws-card-row">
                <select value={k.owner} aria-label="Chi l'ha trovato" onChange={e => giveKnot(i, e.target.value)}>
                  <option value="">Non ancora trovato</option>
                  {characters.map(c => <option key={c.id} value={c.id}>Trovato da {c.name}</option>)}
                </select>
                <label className="toggle small"><input type="checkbox" checked={k.solved} onChange={e => set({ knots: d.knots.map((x, j) => (j === i ? { ...x, solved: e.target.checked } : x)) })} /> Sciolto</label>
              </div>
            </div>
          </div>
        ))}
        <div className={`tt-finale f${solved}`}>
          <b>Finale {FINALI[solved].name}</b>
          <p>{FINALI[solved].text}</p>
          <div className="btn-row">
            <button className="btn btn-ghost small" onClick={() => table.save({ finale: solved, nodiSciolti: solved })}>Rivela il finale al tavolo</button>
            {table.state.finale != null && <button className="btn-link" onClick={() => table.save({ finale: null })}>Nascondi</button>}
          </div>
        </div>
      </section>

      {dict.length > 0 && (
        <section className="panel tt-dict">
          <h2>Dizionario degli Spiriti</h2>
          <p className="hint">Per dare carattere al tuo Spirito o aggiungere altre presenze nel Luogo Infestato. In evidenza quelle adatte al {t.name.replace(/^(Il|La) /, '')}.</p>
          {d.presences.length > 0 && (
            <ul className="tt-presences">
              {d.presences.map(p => (
                <li key={p.id}>
                  <b>{p.name}</b>
                  <BlurInput value={p.notes} placeholder="Dove si manifesta, cosa ripete, cosa vuole" aria-label={`Note su ${p.name}`}
                    onCommit={v => set({ presences: d.presences.map(x => (x.id === p.id ? { ...x, notes: v } : x)) })} />
                  <button className="ws-x" aria-label={`Togli ${p.name}`} onClick={() => set({ presences: d.presences.filter(x => x.id !== p.id) })}>×</button>
                </li>
              ))}
            </ul>
          )}
          <div className="tt-dict-list">
            {[...dict].sort((a, b) => Number(fits(b, d.totem)) - Number(fits(a, d.totem))).map(e => (
              <article key={e.id} className={`tt-dict-entry ${fits(e, d.totem) ? 'fit' : ''}`}>
                <header>
                  <h3>{e.name}</h3>
                  <span className="tt-dict-tags">{e.totems.includes('tutti') ? 'Tutti i Totem' : e.totems.map(x => x[0].toUpperCase() + x.slice(1)).join(', ')}</span>
                </header>
                <p>{openDict === e.id ? e.text : e.text.slice(0, 160) + (e.text.length > 160 ? '…' : '')}</p>
                <div className="ws-cat-foot">
                  <button className="btn-link" onClick={() => setOpenDict(openDict === e.id ? null : e.id)}>{openDict === e.id ? 'Meno' : 'Leggi tutto'}</button>
                  <button className="btn btn-ghost small" onClick={() => set({ presences: [...d.presences, { id: Math.random().toString(36).slice(2, 9), ref: e.id, name: e.name, notes: '' }] })}>Metti in scena</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="panel">
        <h2>Appunti dello Spirito</h2>
        <BlurArea rows={4} value={d.notes} placeholder="Chi era in vita, cosa vuole, cosa teme" onCommit={v => set({ notes: v })} />
      </section>
    </div>
  )
}
