import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Backend, Character } from '../../lib/types'
import { markOne, newId, RES_KINDS, sizeTrack, ws, type Box, type ResKind } from '../../lib/wildsea'
import { resourcePool, useWsContent, type Hazard } from '../../lib/wsContent'
import { Sheet, Spinner, Stepper, useToast } from '../ui'
import { BlurArea, BlurInput } from './bits'
import { Track } from './Track'
import { D6 } from './WsDice'

interface JTrack { id: string; name: string; track: Box[]; hint: string }
interface Scene { id: string; ref?: string; name: string; size: string; subtitle: string; aspects: { name: string; text: string; track: Box[] }[]; quirks: { name: string; text: string }[]; notes: string; open?: boolean }
interface LogItem { id: string; at: string; what: string; result: string; dice: number[] }
interface GmData { dest: string; tracks: JTrack[]; scenes: Scene[]; log: LogItem[]; chart: boolean }

const DEFAULT_TRACKS: JTrack[] = [
  { id: 'progresso', name: 'Progresso', track: Array(6).fill(0), hint: 'Pieno: siete arrivati.' },
  { id: 'rischio', name: 'Rischio', track: Array(6).fill(0), hint: 'Pieno: un nemico potente raggiunge la nave.' },
  { id: 'mappa', name: 'Mappa', track: Array(4).fill(0), hint: 'Pieno: la ciurma ottiene una carta nautica della zona.' },
  { id: 'insurrezione', name: 'Insurrezione', track: Array(4).fill(0), hint: 'Pieno: la ciurma rischia l’ammutinamento.' },
]
const gmOf = (d: Partial<GmData> | null): GmData => ({ dest: '', tracks: DEFAULT_TRACKS, scenes: [], log: [], chart: false, ...(d ?? {}) })

const d6 = () => 1 + Math.floor(Math.random() * 6)
const LOOKOUT = {
  hi: { name: 'Quiete', text: 'Montaggio, riunione, storie attorno al fuoco (un sussurro), canto arboreo, un problema della ciurma, riflessione (si ripulisce il fardello).' },
  mid: { name: 'Ordine', text: 'Una nave vicina, un avamposto, un naufrago, un relitto o una rovina, un deposito di merci, una cospirazione.' },
  lo: { name: 'Natura', text: 'Meteo, caratteristiche del mare, una meraviglia (ripulisce il fardello), un orrore (segna il fardello), un approdo instabile, natura selvaggia.' },
}
const WEATHER = {
  hi: { name: 'Cieli tersi', text: 'Il tempo si rasserena.' },
  mid: { name: 'Stabile', text: 'Il tempo resta com’era.' },
  lo: { name: 'Precipitazioni', text: 'Pioggia o grandine (meno visibilità), sole cocente, una tempesta vivente o un fenomeno strano.' },
}
const THREAT = {
  hi: { name: 'Opportunità', text: 'Nessun pericolo, solo un’occasione.' },
  mid: { name: 'Pericolo con guadagno', text: 'Rischioso, ma con qualcosa di utile da guadagnare.' },
  lo: { name: 'Pericolo immediato', text: 'Minaccia diretta e poco da guadagnare. Dai qualche indizio alla ciurma.' },
}
const band = (n: number) => (n === 6 ? 'hi' : n >= 4 ? 'mid' : 'lo') as 'hi' | 'mid' | 'lo'
const TAGS = ['Robusto', 'Decorato', 'Rotto', 'Puro', 'Curativo', 'Cimelio', 'Marcio', 'Echeggiante', 'Affamato', 'Sbiadita', 'Dettagliata', 'Pre-Verdeggiante']

export function LucciolaTab({ be, campaignId, characters, patchCharacter }: {
  be: Backend; campaignId: string; characters: Character[]; patchCharacter: (id: string, p: Partial<Character>) => Promise<void>
}) {
  const toast = useToast()
  const content = useWsContent(be)
  const [gm, setGm] = useState<GmData | null>(null)
  const ref = useRef<GmData | null>(null)
  ref.current = gm
  const [bestiary, setBestiary] = useState(false)
  useEffect(() => { be.getWsGm(campaignId).then(d => setGm(gmOf(d as Partial<GmData>))).catch(() => setGm(gmOf(null))) }, [be, campaignId])
  const set = useCallback((p: Partial<GmData>) => {
    const next = { ...(ref.current ?? gmOf(null)), ...p }
    setGm(next)
    be.saveWsGm(campaignId, next as unknown as Record<string, unknown>).catch(e => toast({ text: e.message, tone: 'error' }))
  }, [be, campaignId, toast])
  if (!gm) return <Spinner />

  const tr = (id: string) => gm.tracks.find(t => t.id === id)
  const setTrack = (id: string, t: Box[]) => set({ tracks: gm.tracks.map(x => (x.id === id ? { ...x, track: t } : x)) })
  function log(what: string, result: string, dice: number[]) {
    set({ log: [{ id: newId(), at: new Date().toISOString(), what, result, dice }, ...gm!.log].slice(0, 30) })
  }
  function advance(n: number, label: string) {
    const p = tr('progresso')
    if (!p) return
    let t = p.track
    for (let i = 0; i < n; i++) t = markOne(t)
    set({ tracks: gm!.tracks.map(x => (x.id === 'progresso' ? { ...x, track: t } : x)) })
    if (t.every(b => b > 0)) toast({ text: 'Progresso pieno: siete arrivati!' })
    else toast({ text: `${label}: +${n} Progresso` })
  }
  function roll(kind: 'minaccia' | 'vedetta' | 'meteo') {
    const dice = kind === 'minaccia' && gm!.chart ? [d6(), d6()] : [d6()]
    const top = Math.max(...dice)
    const t = (kind === 'minaccia' ? THREAT : kind === 'vedetta' ? LOOKOUT : WEATHER)[band(top)]
    log(kind === 'minaccia' ? 'Minaccia' : kind === 'vedetta' ? 'Di Vedetta' : 'Meteo', `${t.name}: ${t.text}`, dice)
  }
  function addHazard(h: Hazard) {
    const sc: Scene = { id: newId(), ref: h.id, name: h.name, size: h.size, subtitle: h.subtitle, aspects: h.aspects.map(a => ({ name: a.name, text: a.text, track: Array(3).fill(0) as Box[] })), quirks: h.quirks, notes: '', open: true }
    set({ scenes: [sc, ...gm!.scenes] })
    setBestiary(false)
  }

  return (
    <div className="ws-gm-tools">
      <section className="panel ws-journey">
        <div className="section-head">
          <h2>Viaggio</h2>
          <button className="btn btn-ghost small" onClick={() => set({ tracks: gm.tracks.map(t => ({ ...t, track: t.track.map(() => 0 as Box) })) })}>Nuovo viaggio</button>
        </div>
        <label className="field"><span>Destinazione</span><BlurInput value={gm.dest} placeholder="Il porto di Kyther" maxLength={80} onCommit={v => set({ dest: v })} /></label>
        <ul className="ws-jtracks">
          {gm.tracks.map(t => (
            <li key={t.id} className={`jt-${t.id} ${t.track.every(b => b > 0) ? 'full' : ''}`}>
              <span className="ws-rating-name"><b>{t.name}</b><small>{t.hint}</small></span>
              <Track label={t.name} track={t.track} onChange={x => setTrack(t.id, x)} />
              <Stepper value={t.track.length} min={1} max={12} onChange={n => setTrack(t.id, sizeTrack(t.track, n))} />
            </li>
          ))}
        </ul>
        <p className="hint">Questi tracciati li vedi solo tu.</p>
        <h3>Al Timone</h3>
        <div className="btn-row">
          <button className="btn btn-ghost small" onClick={() => advance(1, 'Seguire la rotta')}>Seguire la rotta (+1)</button>
          <button className="btn btn-ghost small" onClick={() => advance(2, 'Avanti tutta')}>Avanti tutta (+2)</button>
          <button className="btn btn-ghost small" onClick={() => toast({ text: 'Gettare l’ancora: niente Progresso, la ciurma riposa o fa un montaggio' })}>Gettare l’ancora</button>
        </div>
      </section>

      <section className="panel ws-secret">
        <h2>Tiri segreti</h2>
        <div className="btn-row">
          <button className="btn btn-primary small" onClick={() => roll('minaccia')}>Minaccia</button>
          <button className="btn btn-ghost small" onClick={() => roll('vedetta')}>Di Vedetta</button>
          <button className="btn btn-ghost small" onClick={() => roll('meteo')}>Meteo</button>
        </div>
        <label className="toggle small"><input type="checkbox" checked={gm.chart} onChange={e => set({ chart: e.target.checked })} /> La ciurma ha una carta nautica della zona (Minaccia con 2d6, tieni il più alto)</label>
        <ol className="ws-gm-log">
          {gm.log.map(l => (
            <li key={l.id}>
              <span className="ws-gm-dice">{l.dice.map((v, i) => <D6 key={i} value={v} size={26} />)}</span>
              <span><b>{l.what}</b> {l.result}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="ws-scenes">
        <div className="section-head">
          <h2>Pericoli in scena</h2>
          <div className="btn-row">
            <button className="btn btn-ghost small" onClick={() => setBestiary(true)} disabled={!content?.hazards.length}>Dal bestiario</button>
            <button className="btn btn-ghost small" onClick={() => set({ scenes: [{ id: newId(), name: 'Nuovo pericolo', size: '', subtitle: '', aspects: [{ name: 'Corpo', text: '', track: [0, 0, 0] }], quirks: [], notes: '', open: true }, ...gm.scenes] })}>Inventane uno</button>
          </div>
        </div>
        {gm.scenes.length === 0 && <p className="empty">Nessun pericolo in scena. Prendine uno dal bestiario: ogni aspetto ha il suo tracciato da segnare.</p>}
        <div className="ws-cards">
          {gm.scenes.map(sc => (
            <SceneCard key={sc.id} sc={sc} onChange={x => set({ scenes: gm.scenes.map(y => (y.id === sc.id ? x : y)) })}
              onRemove={() => set({ scenes: gm.scenes.filter(y => y.id !== sc.id) })} />
          ))}
        </div>
      </section>

      {content && content.bg.length > 0 && <Loot content={content} characters={characters} patchCharacter={patchCharacter} />}

      {bestiary && content && <Bestiary hazards={content.hazards} onClose={() => setBestiary(false)} onPick={addHazard} />}
    </div>
  )
}

function SceneCard({ sc, onChange, onRemove }: { sc: Scene; onChange: (s: Scene) => void; onRemove: () => void }) {
  return (
    <article className="ws-card ws-scene">
      <header className="ws-card-head">
        <h3><BlurInput value={sc.name} aria-label="Nome del pericolo" onCommit={v => onChange({ ...sc, name: v })} /></h3>
        {sc.size && <span className="ws-kind">{sc.size}</span>}
      </header>
      {sc.subtitle && <p className="hint">{sc.subtitle}</p>}
      <ul className="ws-scene-aspects">
        {sc.aspects.map((a, i) => (
          <li key={i}>
            <div className="ws-card-row">
              <b>{a.name}</b>
              <Track size="sm" label={a.name} track={a.track} onChange={t => onChange({ ...sc, aspects: sc.aspects.map((x, j) => (j === i ? { ...x, track: t } : x)) })} />
              <Stepper value={a.track.length} min={1} max={8} onChange={n => onChange({ ...sc, aspects: sc.aspects.map((x, j) => (j === i ? { ...x, track: sizeTrack(x.track, n) } : x)) })} />
            </div>
            {a.text && sc.open && <p className="ws-card-text">{a.text}</p>}
          </li>
        ))}
      </ul>
      {sc.open && sc.quirks.length > 0 && (
        <details className="ws-quirks"><summary>Peculiarità ({sc.quirks.length})</summary>
          <ul>{sc.quirks.map((q, i) => <li key={i}><b>{q.name}</b>{q.name ? ': ' : ''}{q.text}</li>)}</ul>
        </details>
      )}
      {sc.open && <BlurArea rows={2} value={sc.notes} placeholder="Note: dove si trova, cosa vuole, quanti sono" onCommit={v => onChange({ ...sc, notes: v })} />}
      <div className="btn-row">
        <button className="btn-link" onClick={() => onChange({ ...sc, open: !sc.open })}>{sc.open ? 'Compatta' : 'Dettagli'}</button>
        <button className="btn-link" onClick={() => onChange({ ...sc, aspects: [...sc.aspects, { name: 'Nuovo aspetto', text: '', track: [0, 0, 0] }] })}>Aggiungi un tracciato</button>
        <button className="btn-link danger" onClick={onRemove}>Togli dalla scena</button>
      </div>
    </article>
  )
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function Bestiary({ hazards, onClose, onPick }: { hazards: Hazard[]; onClose: () => void; onPick: (h: Hazard) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const list = hazards.filter(h => !q.trim() || norm(`${h.name} ${h.subtitle} ${h.intro}`).includes(norm(q.trim())))
  return (
    <Sheet open onClose={onClose} title="Bestiario dei pericoli" wide>
      <input className="best-search" type="search" placeholder="Cerca: spinolupi, spore, pirati…" value={q} onChange={e => setQ(e.target.value)} />
      <div className="ws-cards">
        {list.map(h => (
          <article key={h.id} className="ws-card cat">
            <header className="ws-card-head"><h3>{h.name}</h3>{h.size && <span className="ws-kind">{h.size}</span>}</header>
            {h.subtitle && <p className="hint">{h.subtitle}</p>}
            <p className="ws-card-text">{open === h.id ? h.intro : h.intro.slice(0, 180) + (h.intro.length > 180 ? '…' : '')}</p>
            {open === h.id && (
              <div className="ws-haz-more">
                {h.drives.length > 0 && <><h4>Motivazioni</h4><ul>{h.drives.map((x, i) => <li key={i}><b>{x.name}</b>{x.name ? ': ' : ''}{x.text}</li>)}</ul></>}
                {h.presence.length > 0 && <><h4>Presenza</h4><ul>{h.presence.map((x, i) => <li key={i}><b>{x.name}</b>{x.name ? ': ' : ''}{x.text}</li>)}</ul></>}
                {h.aspects.length > 0 && <><h4>Aspetti</h4><ul>{h.aspects.map((x, i) => <li key={i}><b>{x.name}</b>{x.name ? ': ' : ''}{x.text}</li>)}</ul></>}
                {h.quirks.length > 0 && <><h4>Peculiarità</h4><ul>{h.quirks.map((x, i) => <li key={i}><b>{x.name}</b>{x.name ? ': ' : ''}{x.text}</li>)}</ul></>}
                <h4>Risorse</h4>
                <p>{RES_KINDS.filter(k => h.res[k.id]?.length).map(k => `${k.name}: ${h.res[k.id].join(', ')}`).join('. ')}</p>
                <p className="hint">Manuale, pag. {h.page}</p>
              </div>
            )}
            <div className="ws-cat-foot">
              <button className="btn-link" onClick={() => setOpen(open === h.id ? null : h.id)}>{open === h.id ? 'Meno' : 'Leggi tutto'}</button>
              <button className="btn btn-ghost small" onClick={() => onPick(h)}>Metti in scena</button>
            </div>
          </article>
        ))}
      </div>
    </Sheet>
  )
}

/** Bottino al volo: una risorsa a caso dal manuale, magari con un'etichetta, da dare a un PG. */
function Loot({ content, characters, patchCharacter }: { content: NonNullable<ReturnType<typeof useWsContent>>; characters: Character[]; patchCharacter: (id: string, p: Partial<Character>) => Promise<void> }) {
  const toast = useToast()
  const pool = useMemo(() => resourcePool(content), [content])
  const [drawn, setDrawn] = useState<{ kind: ResKind; name: string; tag?: string } | null>(null)
  const draw = (kind: ResKind) => {
    const l = pool[kind]
    if (!l.length) return
    setDrawn({ kind, name: l[Math.floor(Math.random() * l.length)], tag: Math.random() < 0.35 ? TAGS[Math.floor(Math.random() * TAGS.length)] : undefined })
  }
  async function give(c: Character) {
    if (!drawn) return
    const s = ws(c)
    const res = { ...s.res, [drawn.kind]: [...s.res[drawn.kind], { id: newId(), name: drawn.name, tag: drawn.tag }] }
    try { await patchCharacter(c.id, { data: { ...(c.data as object), res } as Character['data'] }); toast({ text: `${drawn.name} a ${c.name}` }); setDrawn(null) }
    catch (e) { toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) }
  }
  return (
    <section className="panel ws-loot">
      <h2>Bottino</h2>
      <div className="btn-row">
        {RES_KINDS.map(k => <button key={k.id} className="btn btn-ghost small" onClick={() => draw(k.id)}>{k.one}</button>)}
      </div>
      {drawn && (
        <div className="ws-drawn">
          <p><b>{drawn.name}</b>{drawn.tag && <em> ({drawn.tag})</em>} <small>{RES_KINDS.find(k => k.id === drawn.kind)?.one}</small></p>
          {characters.length > 0 && <div className="btn-row"><span className="hint">Dai a:</span>{characters.map(c => <button key={c.id} className="chip" onClick={() => give(c)}>{c.name}</button>)}</div>}
        </div>
      )}
    </section>
  )
}
