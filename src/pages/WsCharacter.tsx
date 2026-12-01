import { useEffect, useState } from 'react'
import { useApp } from '../App'
import type { Character, Roll } from '../lib/types'
import { useCampaignLive } from '../lib/live'
import { ErrorLine, Sheet, Spinner, Stepper, useAsync, useToast } from '../components/ui'
import { TopBar } from '../components/TopBar'
import { AccentPicker, Avatar, PortraitPicker, accentVars } from '../components/Portrait'
import {
  ASPECT_KIND, EDGES, LANG_LEVEL, LANGS, newId, ORIGINI, poolText, RES_KINDS, RUOLI, SKILLS, STIRPI, TEMP_KIND, sizeTrack, ws,
  type AspectKind, type Box, type ResKind, type TempKind, type WsAspect, type WsSheet, type WsTemp,
} from '../lib/wildsea'
import { Ranks, Track } from '../components/ws/Track'
import { BlurArea, BlurInput } from '../components/ws/bits'
import { PoolRoller, type PoolPreset, type PoolRequest } from '../components/ws/PoolRoller'
import { D6, WsDiceOverlay, WsRollLog } from '../components/ws/WsDice'
import { AspectCatalog } from '../components/ws/AspectCatalog'
import { bgByName, useWsContent, type Background } from '../lib/wsContent'

type Tab = 'scheda' | 'aspetti' | 'bagaglio' | 'tiri'
const TAB_LABEL: Record<Tab, string> = { scheda: 'Scheda', aspetti: 'Aspetti', bagaglio: 'Bagaglio', tiri: 'Tiri' }

export function WsCharacterPage({ id }: { id: string }) {
  const { be, user } = useApp()
  const toast = useToast()
  const [campaignId, setCampaignId] = useState<string>()
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('scheda')
  const [ranksEdit, setRanksEdit] = useState(false)
  const [roller, setRoller] = useState<PoolPreset | null | false>(false)
  const [overlay, setOverlay] = useState<Roll | null>(null)
  const [editing, setEditing] = useState(false)
  const [catalog, setCatalog] = useState(false)
  const rolling = useAsync()

  useEffect(() => { be.getCharacter(id).then(c => setCampaignId(c.campaign_id)).catch(e => setLoadErr(e.message)) }, [be, id])
  const content = useWsContent(be)
  const live = useCampaignLive(be, campaignId, user.id, r => { if (r.kind === 'pool') toast({ text: poolText(r), tone: 'info' }) })
  const c = live.characters.find(x => x.id === id)

  if (loadErr) return <div className="center-screen"><ErrorLine error={loadErr} /><a href="#/ws">Torna alla home</a></div>
  if (!campaignId || live.loading || !live.campaign) return <div className="center-screen"><Spinner /></div>
  if (!c) return <div className="center-screen"><p>Questo personaggio non esiste più.</p><a href={`#/c/${campaignId}`}>Torna alla campagna</a></div>

  const s = ws(c)
  const isGm = live.campaign.gm_id === user.id
  const canEdit = c.owner_id === user.id || isGm
  const solo = !!live.campaign.solo
  const back = solo ? '#/ws' : `#/c/${campaignId}`
  const patch = (p: Partial<Character>) => live.patchCharacter(c.id, p).catch(e => toast({ text: e.message, tone: 'error' }))
  const patchData = (p: Partial<WsSheet>) => patch({ data: { ...(c.data as object), ...p } as Character['data'] })

  async function roll(req: PoolRequest) {
    const r = await rolling.run(() => be.rollPool(campaignId!, c!.id, req))
    if (!r) { toast({ text: rolling.error ?? 'Tiro non riuscito', tone: 'error' }); return }
    live.addRoll(r)
    setRoller(false)
    setOverlay(r)
  }

  const line = [s.stirpe, s.origine, s.ruolo].filter(Boolean).join(', ')

  return (
    <div className="char-page ws-char" style={accentVars(s)}>
      <TopBar game="wildsea" title={solo ? 'Scheda personale' : live.campaign.name} back={back}
        right={canEdit && <button className="btn btn-ghost small" onClick={() => setEditing(true)}>Modifica</button>} />

      <header className="ws-hero">
        <Avatar url={s.portrait_url} name={c.name} accent={s.accent} accent2={s.accent2} size={84} />
        <div>
          <h1 className="char-name">{c.name}</h1>
          {line && <p className="char-line">{line}{s.pronouns && <span className="pron"> ({s.pronouns})</span>}</p>}
          {!line && canEdit && <button className="btn-link" onClick={() => setEditing(true)}>Scegli stirpe, origine e ruolo</button>}
        </div>
      </header>

      <nav className="tabs" role="tablist">
        {(Object.keys(TAB_LABEL) as Tab[]).map(t => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'sel' : ''} onClick={() => setTab(t)}>{TAB_LABEL[t]}</button>
        ))}
      </nav>

      <main className="page tab-page ws-page">
        {tab === 'scheda' && (
          <>
            <section>
              <div className="section-head">
                <h2>Specializzazioni</h2>
                {canEdit && <button className="btn btn-ghost small" onClick={() => setRanksEdit(!ranksEdit)}>{ranksEdit ? 'Fatto' : 'Cambia gradi'}</button>}
              </div>
              <div className="ws-edges">
                {EDGES.map(e => {
                  const on = s.edges.includes(e.id)
                  if (ranksEdit) return (
                    <button key={e.id} type="button" className={`ws-edge ${on ? 'on' : ''}`} aria-pressed={on}
                      onClick={() => patchData({ edges: on ? s.edges.filter(x => x !== e.id) : [...s.edges, e.id] })}>
                      <b>{e.name}</b><small>{e.hint}</small>
                    </button>
                  )
                  return on && canEdit
                    ? <button key={e.id} type="button" className="ws-edge on" onClick={() => setRoller({ edge: e.id })}><b>{e.name}</b><small>{e.hint}</small></button>
                    : <span key={e.id} className={`ws-edge ${on ? 'on' : ''}`}><b>{e.name}</b><small>{e.hint}</small></span>
                })}
              </div>
            </section>

            <section>
              <h2>Abilità</h2>
              <ul className="ws-skills">
                {SKILLS.map(x => {
                  const n = s.skills[x.id] ?? 0
                  return (
                    <li key={x.id} className={n ? 'has' : ''}>
                      {canEdit && !ranksEdit
                        ? <button type="button" className="ws-skill" onClick={() => setRoller({ skill: x.id, edge: s.edges.length === 1 ? s.edges[0] : undefined })}><b>{x.name}</b><small>{x.hint}</small></button>
                        : <span className="ws-skill"><b>{x.name}</b><small>{x.hint}</small></span>}
                      <Ranks label={x.name} value={n} onChange={ranksEdit ? v => patchData({ skills: { ...s.skills, [x.id]: v } }) : undefined} />
                    </li>
                  )
                })}
              </ul>
            </section>

            <section>
              <h2>Lingue</h2>
              <ul className="ws-skills langs">
                {LANGS.map(x => {
                  const n = s.langs[x.id] ?? 0
                  return (
                    <li key={x.id} className={n ? 'has' : ''}>
                      {canEdit && !ranksEdit && n > 0
                        ? <button type="button" className="ws-skill" onClick={() => setRoller({ skill: x.id })}><b>{x.name}</b><small>{LANG_LEVEL[n]}</small></button>
                        : <span className="ws-skill"><b>{x.name}</b><small>{n ? LANG_LEVEL[n] : x.hint}</small></span>}
                      <Ranks label={x.name} value={n} onChange={ranksEdit ? v => patchData({ langs: { ...s.langs, [x.id]: v } }) : undefined} />
                    </li>
                  )
                })}
              </ul>
            </section>
          </>
        )}

        {tab === 'aspetti' && (
          <>
            <section>
              <div className="section-head"><h2>Aspetti <small>{s.aspects.length} di 7</small></h2></div>
              {s.aspects.length === 0 && <p className="empty">Nessun aspetto ancora: tratti, attrezzature e famigli del personaggio.</p>}
              <div className="ws-cards">
                {s.aspects.map(a => (
                  <TrackCard key={a.id} item={a} kinds={ASPECT_KIND} canEdit={canEdit}
                    onChange={na => patchData({ aspects: s.aspects.map(x => (x.id === a.id ? na as WsAspect : x)) })}
                    onDelete={() => patchData({ aspects: s.aspects.filter(x => x.id !== a.id) })} />
                ))}
              </div>
              {canEdit && (
                <div className="btn-row">
                  {content && content.bg.length > 0 && <button className="btn btn-ghost" onClick={() => setCatalog(true)}>Aggiungi dal manuale</button>}
                  <button className="btn btn-ghost" onClick={() => patchData({ aspects: [...s.aspects, { id: newId(), name: '', kind: 'tratto', track: [0, 0, 0], details: '' }] })}>Scrivi un aspetto tuo</button>
                </div>
              )}
            </section>
            <section>
              <h2>Tracciati temporanei</h2>
              {s.temps.length === 0 && <p className="empty">Bonus, ferite e progetti compaiono qui.</p>}
              <div className="ws-cards">
                {s.temps.map(a => (
                  <TrackCard key={a.id} item={a} kinds={TEMP_KIND} canEdit={canEdit}
                    onChange={na => patchData({ temps: s.temps.map(x => (x.id === a.id ? na as WsTemp : x)) })}
                    onDelete={() => patchData({ temps: s.temps.filter(x => x.id !== a.id) })} />
                ))}
              </div>
              {canEdit && (
                <div className="btn-row">
                  <button className="btn btn-ghost" onClick={() => patchData({ temps: [...s.temps, { id: newId(), name: '', kind: 'ferita', track: [0, 0], details: '' }] })}>Aggiungi una ferita</button>
                  <button className="btn btn-ghost" onClick={() => patchData({ temps: [...s.temps, { id: newId(), name: '', kind: 'bonus', track: [0, 0], details: '' }] })}>Aggiungi un bonus o un progetto</button>
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'bagaglio' && <Bagaglio s={s} canEdit={canEdit} patchData={patchData} />}

        {tab === 'tiri' && <WsRollLog rolls={live.rolls} limit={40} />}
      </main>

      {canEdit && (
        <button className={`fab ws-fab ${rolling.busy ? 'busy' : ''}`} onClick={() => setRoller(null)} aria-label="Tira la riserva di dadi">
          <span className="ws-fab-dice" aria-hidden="true"><D6 value={6} size={26} /><D6 value={4} size={22} /></span>
          <span>Tira</span>
        </button>
      )}

      <PoolRoller open={roller !== false} onClose={() => setRoller(false)} sheet={s} preset={roller || null} onRoll={roll} busy={rolling.busy} />
      {overlay && <WsDiceOverlay roll={overlay} onClose={() => setOverlay(null)} />}
      {catalog && content && (
        <Sheet open onClose={() => setCatalog(false)} title="Aspetti dal manuale" wide>
          <AspectCatalog content={content} prefer={[s.stirpe, s.origine, s.ruolo].map(n => bgByName(content, n)).filter(Boolean) as Background[]}
            taken={s.aspects.map(a => a.name)}
            onPick={a => { patchData({ aspects: [...s.aspects, { id: newId(), name: a.name, kind: a.kind, track: Array(a.size).fill(0), details: a.text }] }); setCatalog(false) }} />
        </Sheet>
      )}
      {editing && <WsEditSheet c={c} s={s} onClose={() => setEditing(false)} patch={patch}
        onDelete={async () => { await be.deleteCharacter(c.id); location.hash = back }} />}
    </div>
  )
}

/** Aspetto o tracciato temporaneo: tracciato sempre segnabile, testo modificabile con la matita. */
function TrackCard<K extends string>({ item, kinds, canEdit, onChange, onDelete }: {
  item: { id: string; name: string; kind: K; track: Box[]; details: string }
  kinds: Record<K, string>; canEdit: boolean
  onChange: (x: { id: string; name: string; kind: K; track: Box[]; details: string }) => void; onDelete: () => void
}) {
  const [edit, setEdit] = useState(!item.name)
  const full = item.track.length > 0 && item.track.every(b => b > 0)
  return (
    <article className={`ws-card k-${item.kind} ${full ? 'full' : ''}`}>
      {edit && canEdit ? (
        <div className="ws-card-edit">
          <label className="field"><span>Nome</span><BlurInput value={item.name} maxLength={60} autoFocus={!item.name} placeholder="Occhi di Linfa" onCommit={v => onChange({ ...item, name: v })} /></label>
          <div className="ws-card-row">
            <label className="field"><span>Tipo</span>
              <select value={item.kind} onChange={e => onChange({ ...item, kind: e.target.value as K })}>
                {(Object.keys(kinds) as K[]).map(k => <option key={k} value={k}>{kinds[k]}</option>)}
              </select>
            </label>
            <div className="field"><span>Caselle</span><Stepper value={item.track.length} min={1} max={8} onChange={n => onChange({ ...item, track: sizeTrack(item.track, n) })} /></div>
          </div>
          <label className="field"><span>Regola speciale e dettagli</span><BlurArea rows={3} value={item.details} onCommit={v => onChange({ ...item, details: v })} /></label>
          <div className="btn-row">
            <button className="btn btn-primary small" onClick={() => setEdit(false)}>Fatto</button>
            <button className="btn btn-danger small" onClick={onDelete}>Elimina</button>
          </div>
        </div>
      ) : (
        <>
          <header className="ws-card-head">
            <h3>{item.name || 'Senza nome'}</h3>
            <span className="ws-kind">{kinds[item.kind]}</span>
            {canEdit && <button className="icon-btn small" onClick={() => setEdit(true)} aria-label={`Modifica ${item.name}`}>✎</button>}
          </header>
          <Track label={item.name} track={item.track} onChange={canEdit ? t => onChange({ ...item, track: t }) : undefined} />
          {item.details && <p className="ws-card-text pre">{item.details}</p>}
        </>
      )}
    </article>
  )
}

function Bagaglio({ s, canEdit, patchData }: { s: WsSheet; canEdit: boolean; patchData: (p: Partial<WsSheet>) => void }) {
  return (
    <>
      <section>
        <h2>Risorse</h2>
        <div className="ws-res-grid">
          {RES_KINDS.map(k => <ResourceBox key={k.id} kind={k.id} s={s} canEdit={canEdit} patchData={patchData} />)}
        </div>
      </section>

      <section>
        <h2>Motivazioni</h2>
        <ol className="ws-lines">
          {s.drives.map((d, i) => (
            <li key={i}>{canEdit
              ? <BlurInput value={d} maxLength={120} placeholder="Ritrovare la nave di mia madre" aria-label={`Motivazione ${i + 1}`} onCommit={v => patchData({ drives: s.drives.map((x, j) => (j === i ? v : x)) })} />
              : <span>{d || '—'}</span>}</li>
          ))}
        </ol>
      </section>

      <section>
        <h2>Fardelli</h2>
        <ul className="ws-lines mires">
          {s.mires.map((m, i) => (
            <li key={i}>
              {canEdit
                ? <BlurInput value={m.text} maxLength={120} placeholder="Il cielo lontano ti chiama" aria-label={`Fardello ${i + 1}`} onCommit={v => patchData({ mires: s.mires.map((x, j) => (j === i ? { ...x, text: v } : x)) })} />
                : <span>{m.text || '—'}</span>}
              <Track size="sm" label={`Fardello ${i + 1}`} track={m.track} onChange={canEdit ? t => patchData({ mires: s.mires.map((x, j) => (j === i ? { ...x, track: t } : x)) }) : undefined} />
            </li>
          ))}
        </ul>
        <p className="hint">Quando agisci contro un fardello subisci una riduzione pari alle caselle segnate.</p>
      </section>

      <Milestones s={s} canEdit={canEdit} patchData={patchData} />

      <section>
        <h2>Note</h2>
        {canEdit ? <BlurArea rows={4} value={s.notes ?? ''} placeholder="Contatti, debiti, rotte da ricordare" onCommit={v => patchData({ notes: v })} /> : <p className="pre">{s.notes || '—'}</p>}
      </section>
    </>
  )
}

function ResourceBox({ kind, s, canEdit, patchData }: { kind: ResKind; s: WsSheet; canEdit: boolean; patchData: (p: Partial<WsSheet>) => void }) {
  const meta = RES_KINDS.find(k => k.id === kind)!
  const list = s.res[kind]
  const [name, setName] = useState('')
  const [tag, setTag] = useState('')
  const set = (l: typeof list) => patchData({ res: { ...s.res, [kind]: l } })
  return (
    <div className={`ws-res r-${kind}`}>
      <h3>{meta.name} <small>{list.length || ''}</small></h3>
      {list.length === 0 && <p className="empty">Niente</p>}
      <ul>
        {list.map(r => (
          <li key={r.id}>
            <span>{r.name}{r.tag && <em>{r.tag}</em>}</span>
            {canEdit && <button className="ws-x" onClick={() => set(list.filter(x => x.id !== r.id))} aria-label={`Usa o togli ${r.name}`}>×</button>}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form className="ws-res-add" onSubmit={e => { e.preventDefault(); if (!name.trim()) return; set([...list, { id: newId(), name: name.trim(), tag: tag.trim() || undefined }]); setName(''); setTag('') }}>
          <input value={name} onChange={e => setName(e.target.value)} placeholder={`Nuovo ${meta.one.toLowerCase()}`} maxLength={60} aria-label={`Nome del ${meta.one.toLowerCase()}`} />
          <input value={tag} onChange={e => setTag(e.target.value)} placeholder="Etichetta" maxLength={30} aria-label="Etichetta" className="tag" />
          <button className="btn btn-ghost small" disabled={!name.trim()}>Aggiungi</button>
        </form>
      )}
    </div>
  )
}

function Milestones({ s, canEdit, patchData }: { s: WsSheet; canEdit: boolean; patchData: (p: Partial<WsSheet>) => void }) {
  const [text, setText] = useState('')
  const [major, setMajor] = useState(false)
  const set = (m: WsSheet['milestones']) => patchData({ milestones: m })
  return (
    <section>
      <h2>Avanzamenti</h2>
      {s.milestones.length === 0 && <p className="empty">Ancora nessuno. Si guadagnano soddisfacendo le motivazioni.</p>}
      <ul className="ws-miles">
        {s.milestones.map(m => (
          <li key={m.id} className={m.used ? 'used' : ''}>
            <span className={`ws-mile-kind ${m.major ? 'major' : ''}`}>{m.major ? 'Maggiore' : 'Minore'}</span>
            <span className="ws-mile-text">{m.text}</span>
            {canEdit && <label className="toggle small"><input type="checkbox" checked={m.used} onChange={e => set(s.milestones.map(x => (x.id === m.id ? { ...x, used: e.target.checked } : x)))} /> Speso</label>}
            {canEdit && <button className="ws-x" onClick={() => set(s.milestones.filter(x => x.id !== m.id))} aria-label={`Elimina ${m.text}`}>×</button>}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form className="ws-res-add" onSubmit={e => { e.preventDefault(); if (!text.trim()) return; set([...s.milestones, { id: newId(), text: text.trim(), major, used: false }]); setText('') }}>
          <input value={text} onChange={e => setText(e.target.value)} placeholder="Sopravvissuto al Crollo" maxLength={80} aria-label="Nuovo avanzamento" />
          <div className="seg tight" role="radiogroup" aria-label="Tipo di avanzamento">
            <button type="button" role="radio" aria-checked={!major} className={!major ? 'sel' : ''} onClick={() => setMajor(false)}>Minore</button>
            <button type="button" role="radio" aria-checked={major} className={major ? 'sel' : ''} onClick={() => setMajor(true)}>Maggiore</button>
          </div>
          <button className="btn btn-ghost small" disabled={!text.trim()}>Aggiungi</button>
        </form>
      )}
    </section>
  )
}

/** Nome, background, colori e ritratto. */
function WsEditSheet({ c, s, onClose, patch, onDelete }: { c: Character; s: WsSheet; onClose: () => void; patch: (p: Partial<Character>) => void; onDelete: () => Promise<void> }) {
  const { be } = useApp()
  const [name, setName] = useState(c.name)
  const [d, setD] = useState<WsSheet>(() => structuredClone(s))
  const [confirmDel, setConfirmDel] = useState(false)
  const up = useAsync()
  const del = useAsync()
  const set = (p: Partial<WsSheet>) => setD(x => ({ ...x, ...p }))
  async function pickPortrait(blob: Blob) {
    const url = await up.run(() => be.uploadPortrait(c.campaign_id, c.id, blob))
    if (!url) return
    const old = d.portrait_url
    set({ portrait_url: url })
    patch({ data: { ...(c.data as object), portrait_url: url } as Character['data'] })
    if (old) be.deletePortrait(old).catch(() => {})
  }
  function removePortrait() {
    const old = d.portrait_url
    set({ portrait_url: undefined })
    patch({ data: { ...(c.data as object), portrait_url: undefined } as Character['data'] })
    if (old) be.deletePortrait(old).catch(() => {})
  }
  return (
    <Sheet open onClose={onClose} title="Modifica personaggio" wide>
      <p className="field-title">Ritratto</p>
      <PortraitPicker current={d.portrait_url} name={name} accent={d.accent} accent2={d.accent2} busy={up.busy} onPick={pickPortrait} onRemove={removePortrait} />
      <ErrorLine error={up.error} />
      <p className="field-title">Colori del personaggio</p>
      <AccentPicker accent={d.accent ?? ''} accent2={d.accent2} onChange={(accent, accent2) => set({ accent, accent2 })} />
      <div className="two-col">
        <label className="field"><span>Nome</span><input value={name} maxLength={60} onChange={e => setName(e.target.value)} /></label>
        <label className="field"><span>Pronomi</span><input value={d.pronouns ?? ''} onChange={e => set({ pronouns: e.target.value })} /></label>
        <BgField label="Stirpe" value={d.stirpe} options={STIRPI} onChange={v => set({ stirpe: v })} />
        <BgField label="Origine" value={d.origine} options={ORIGINI} onChange={v => set({ origine: v })} />
        <BgField label="Ruolo" value={d.ruolo} options={RUOLI} onChange={v => set({ ruolo: v })} />
      </div>
      <button className="btn btn-primary btn-block" onClick={() => { patch({ name: name.trim() || c.name, data: { ...(c.data as object), ...d } as Character['data'] }); onClose() }}>Salva</button>
      <hr />
      {!confirmDel
        ? <button className="btn btn-danger" onClick={() => setConfirmDel(true)}>Elimina il personaggio</button>
        : <div className="confirm-row"><p>Eliminare {c.name} per sempre?</p><button className="btn btn-danger" disabled={del.busy} onClick={() => del.run(onDelete)}>Sì, elimina</button><button className="btn btn-ghost" onClick={() => setConfirmDel(false)}>No</button></div>}
      <ErrorLine error={del.error} />
    </Sheet>
  )
}

export function BgField({ label, value, options, onChange }: { label: string; value?: string; options: string[]; onChange: (v: string) => void }) {
  const listId = `bg-${label}`
  return (
    <label className="field"><span>{label}</span>
      <input list={listId} value={value ?? ''} onChange={e => onChange(e.target.value)} placeholder={options[0]} />
      <datalist id={listId}>{options.map(o => <option key={o} value={o} />)}</datalist>
    </label>
  )
}
