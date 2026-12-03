/** Sezioni dello scontro oltre agli avversari: ambienti, bottino, note. Più l'elenco degli scontri. */
import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../App'
import { go } from '../lib/router'
import { ENVIRONMENTS, getEnvironment, type EnvironmentDef, type EnvFeature } from '../data/environments'
import { getLoot, LOOT, RARITIES, rollLoot, type LootKind } from '../data/loot'
import { battlePointsSpent, newUid, parseDice } from '../lib/adversaries'
import type { Adversary, Character, Encounter, EncounterEnv, EncounterLoot, Roll } from '../lib/types'
import { Sheet, Stepper, useToast } from './ui'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const DICE_RE = /\b(\d+d\d+(?:\s*\+\s*\d+)?)\b/g

/* ------------------------------------------------------------------ elenco */

const STAGE_LABEL = { in_corso: 'In corso', pronto: 'Pronti', concluso: 'Conclusi' } as const
export const stageOf = (e: Encounter) => e.stage ?? 'pronto'

export function EncounterList({ list, party, byId, onOpen, onNew, onDuplicate, onDelete, onStart }: {
  list: Encounter[]; party: number; byId: (id: string) => Adversary | undefined
  onOpen: (e: Encounter) => void; onNew: () => void; onDuplicate: (e: Encounter) => void; onDelete: (e: Encounter) => void; onStart: (e: Encounter) => void
}) {
  const [q, setQ] = useState('')
  const [showDone, setShowDone] = useState(false)
  const shown = list.filter(e => !q || norm(e.name).includes(norm(q)))
  const date = (s: string) => new Date(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })
  const row = (e: Encounter) => {
    const alive = e.units.filter(u => !u.defeated).length
    const st = stageOf(e)
    return (
      <li key={e.id} className={`enc-row st-${st}`}>
        <button className="enc-row-main" onClick={() => onOpen(e)}>
          <span className="er-name">{e.name || 'Senza nome'}</span>
          <span className="er-chips">
            <span>{e.units.length ? (st === 'pronto' ? `${e.units.length} avversari` : `${alive}/${e.units.length} avversari`) : 'nessun avversario'}</span>
            {(e.environments?.length ?? 0) > 0 && <span>{e.environments!.length} {e.environments!.length === 1 ? 'ambiente' : 'ambienti'}</span>}
            {(e.loot?.length ?? 0) > 0 && <span>{e.loot!.length} bottino</span>}
            {e.start_fear != null && <span>Paura {e.start_fear}</span>}
            {e.notes?.trim() && <span>note</span>}
          </span>
          <span className="er-bp" title="Punti battaglia spesi">{battlePointsSpent(e.units, byId, party)} PB</span>
          <span className="er-date">{date(e.updated_at || e.created_at)}</span>
        </button>
        <span className="er-actions">
          {st === 'pronto' && <button className="btn btn-hope small" onClick={() => onStart(e)}>Avvia</button>}
          <button className="btn btn-ghost small" onClick={() => onDuplicate(e)}>Duplica</button>
          <button className="btn btn-ghost small danger-text" onClick={() => onDelete(e)}>Elimina</button>
        </span>
      </li>
    )
  }
  const groups = (['in_corso', 'pronto', 'concluso'] as const).map(st => ({ st, items: shown.filter(e => stageOf(e) === st) }))
  return (
    <div className="enc-list">
      <div className="enc-list-head">
        <h2>I tuoi scontri</h2>
        <button className="btn btn-primary" onClick={onNew}>Prepara uno scontro</button>
      </div>
      {list.length > 3 && <input className="best-search" type="search" placeholder="Cerca uno scontro" value={q} onChange={e => setQ(e.target.value)} />}
      {list.length === 0 && <p className="empty">Prepara gli scontri prima della sessione: avversari, ambienti, bottino, note e la Paura da cui partire. Al tavolo li avvii con un tocco. I giocatori non vedono niente di questa pagina.</p>}
      {groups.map(({ st, items }) => items.length === 0 ? null : (
        <section key={st} className="enc-group">
          {st === 'concluso'
            ? <button className="link-btn enc-group-h" onClick={() => setShowDone(v => !v)} aria-expanded={showDone}>{STAGE_LABEL[st]} <small>{items.length}</small> {showDone ? '▾' : '▸'}</button>
            : <h3 className="enc-group-h">{STAGE_LABEL[st]} <small>{items.length}</small></h3>}
          {(st !== 'concluso' || showDone) && <ul className="enc-rows">{items.map(row)}</ul>}
        </section>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ ambienti */

function envOf(e: EncounterEnv): EnvironmentDef | null {
  if (e.env) return getEnvironment(e.env) ?? null
  if (e.custom) return { id: e.uid, name: e.custom.name, tier: 0, kind: 'Evento', desc: '', impulses: '', difficulty: '', advText: '', advs: [], features: [{ name: 'Note', kind: 'Passivo', text: e.custom.text }], custom: true }
  return null
}
const fearCost = (t: string) => {
  const m = t.match(/[Ss]pendete (una|2|3) Paur/)
  return m ? (m[1] === 'una' ? 1 : Number(m[1])) : 0
}

export function EnvironmentsPane({ items, bestiary, onChange, onAddAdversary, onRoll, onFear }: {
  items: EncounterEnv[]; bestiary: Adversary[]; onChange: (xs: EncounterEnv[]) => void
  onAddAdversary: (a: Adversary) => void; onRoll: (label: string, formula: string) => void; onFear: (n: number) => Promise<boolean>
}) {
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState<string | null>(items[0]?.uid ?? null)
  const findAdv = useMemo(() => {
    const m = new Map(bestiary.map(a => [norm(a.name_en ?? ''), a]))
    return (en: string) => m.get(norm(en)) ?? m.get(norm(en).replace(/s$/, ''))
  }, [bestiary])
  return (
    <div className="env-pane">
      <div className="pane-actions">
        <button className="btn btn-primary" onClick={() => setAdding(true)}>Aggiungi ambiente</button>
      </div>
      {items.length === 0 && <p className="empty">Gli ambienti sono il luogo dello scontro: hanno una Difficoltà, privilegi propri e possono spendere Paura come un avversario.</p>}
      <div className="env-cards">
        {items.map(it => {
          const e = envOf(it)
          if (!e) return null
          const isOpen = open === it.uid
          return (
            <article key={it.uid} className={`env-card ${isOpen ? 'open' : ''}`}>
              <button className="env-head" onClick={() => setOpen(isOpen ? null : it.uid)} aria-expanded={isOpen}>
                <span className="env-name">{e.name}</span>
                <span className="env-meta">
                  {e.tier > 0 && <span>Rango {e.tier}</span>}
                  {!e.custom && <span>{e.kind}</span>}
                  {e.difficulty && <span className="env-diff">Diff. {e.difficulty}</span>}
                </span>
              </button>
              {isOpen && (
                <div className="env-body">
                  {e.desc && <p className="env-desc">{e.desc}</p>}
                  {e.impulses && <p className="env-line"><b>Impulsi:</b> {e.impulses}</p>}
                  {e.advs.length > 0 && (
                    <div className="env-advs">
                      <b>Avversari possibili</b>
                      <span className="chip-grid">
                        {e.advs.map(en => {
                          const a = findAdv(en)
                          return a
                            ? <button key={en} className="chip" title="Aggiungi allo scontro" onClick={() => onAddAdversary(a)}>+ {a.name}</button>
                            : <span key={en} className="chip disabled">{en}</span>
                        })}
                      </span>
                    </div>
                  )}
                  {!e.advs.length && e.advText && <p className="env-line"><b>Avversari possibili:</b> {e.advText}</p>}
                  <ul className="env-feats">
                    {e.features.map((f, i) => <EnvFeatureRow key={i} f={f} envName={e.name} onRoll={onRoll} onFear={onFear} />)}
                  </ul>
                  <button className="btn btn-ghost small danger-text" onClick={() => onChange(items.filter(x => x.uid !== it.uid))}>Togli dallo scontro</button>
                </div>
              )}
            </article>
          )
        })}
      </div>
      {adding && <EnvironmentSheet onClose={() => setAdding(false)} onAdd={x => { onChange([...items, x]); setOpen(x.uid); setAdding(false) }} />}
    </div>
  )
}

function EnvFeatureRow({ f, envName, onRoll, onFear }: { f: EnvFeature; envName: string; onRoll: (label: string, formula: string) => void; onFear: (n: number) => Promise<boolean> }) {
  const toast = useToast()
  const fear = fearCost(f.text)
  const dice = [...new Set([...(f.text + ' ' + (f.list ?? []).join(' ')).matchAll(DICE_RE)].map(m => m[1].replace(/\s/g, '')))]
  return (
    <li className={`env-feat k-${f.kind}`}>
      <p><b>{f.name}</b> <span className="uf-kind">{f.kind}</span>: {f.text}</p>
      {f.list && <ul className="env-list">{f.list.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      {f.q && <p className="env-q">{f.q}</p>}
      {(fear > 0 || dice.length > 0) && (
        <div className="env-btns">
          {fear > 0 && <button className="btn btn-fear small" onClick={async () => { if (await onFear(fear)) toast({ text: `${f.name}: −${fear} Paura`, tone: 'fear' }) }}>Spendi {fear} Paura</button>}
          {dice.map(d => <button key={d} className="btn btn-dmg small" onClick={() => onRoll(`${envName}: ${f.name}`, d)}>Tira {d}</button>)}
        </div>
      )}
    </li>
  )
}

function EnvironmentSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (e: EncounterEnv) => void }) {
  const [q, setQ] = useState('')
  const [tier, setTier] = useState<number | null>(null)
  const [kind, setKind] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [custom, setCustom] = useState(false)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const shown = ENVIRONMENTS.filter(e => (tier == null || e.tier === tier) && (kind == null || e.kind === kind) && (!q || norm(e.name + ' ' + e.desc).includes(norm(q))))
  return (
    <Sheet open onClose={onClose} title="Ambienti" wide>
      {!custom ? (
        <>
          <input className="best-search" type="search" placeholder="Cerca un ambiente" value={q} onChange={e => setQ(e.target.value)} autoFocus />
          <div className="best-filters">
            {[1, 2, 3, 4].map(t => <button key={t} className={`chip ${tier === t ? 'sel' : ''}`} onClick={() => setTier(tier === t ? null : t)}>Rango {t}</button>)}
          </div>
          <div className="best-filters">
            {['Esplorazione', 'Sociale', 'Attraversamento', 'Evento'].map(k => <button key={k} className={`chip ${kind === k ? 'sel' : ''}`} onClick={() => setKind(kind === k ? null : k)}>{k}</button>)}
          </div>
          <ul className="best-list">
            {shown.map(e => (
              <li key={e.id} className={open === e.id ? 'open' : ''}>
                <button className="best-row" onClick={() => setOpen(open === e.id ? null : e.id)}>
                  <span className="br-name">{e.name}</span>
                  <span className="br-meta">{e.kind}, R{e.tier}</span>
                  <span className="br-stats">Diff. {e.difficulty.replace(/ \(.*\)/, '')}</span>
                </button>
                {open === e.id && (
                  <div className="best-detail">
                    <p className="bd-desc">{e.desc}</p>
                    <p className="bd-line">Impulsi: {e.impulses}</p>
                    <ul className="bd-feats">{e.features.map(f => <li key={f.name}><b>{f.name}</b> <span className="uf-kind">{f.kind}</span></li>)}</ul>
                    <div className="bd-add"><button className="btn btn-primary small" onClick={() => onAdd({ uid: newUid(), env: e.id })}>Aggiungi allo scontro</button></div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <button className="btn btn-ghost wide" onClick={() => setCustom(true)}>Crea un ambiente tuo</button>
        </>
      ) : (
        <>
          <label className="field"><span>Nome</span><input value={name} maxLength={80} onChange={e => setName(e.target.value)} placeholder="La Forgia Sommersa" autoFocus /></label>
          <label className="field"><span>Descrizione, Difficoltà, privilegi</span><textarea rows={8} value={text} onChange={e => setText(e.target.value)} placeholder={'Difficoltà 13\nCorrente Gelida (Azione): spendete una Paura… 2d6+3 danni fisici'} /></label>
          <p className="hint">I dadi scritti nel testo (per esempio 2d6+3) diventano pulsanti da tirare, e «spendete una Paura» un pulsante per spenderla.</p>
          <div className="bd-add">
            <button className="btn btn-ghost" onClick={() => setCustom(false)}>Indietro</button>
            <button className="btn btn-primary" disabled={!name.trim()} onClick={() => onAdd({ uid: newUid(), custom: { name: name.trim(), text: text.trim() } })}>Aggiungi allo scontro</button>
          </div>
        </>
      )}
    </Sheet>
  )
}

/* ------------------------------------------------------------------ bottino */

const KIND_LABEL: Record<string, string> = { item: 'Oggetto', consumable: 'Consumabile', gold: 'Oro' }
function lootOf(l: EncounterLoot) {
  if (l.loot) { const d = getLoot(l.loot); return d ? { name: d.name, text: d.text, kind: d.kind as string, n: d.n } : null }
  return l.custom ? { ...l.custom, n: 0 } : null
}

export function LootPane({ items, characters, onChange, onGive }: {
  items: EncounterLoot[]; characters: Character[]; onChange: (xs: EncounterLoot[]) => void
  onGive: (l: EncounterLoot, c: Character) => Promise<void>
}) {
  const [adding, setAdding] = useState<null | 'list' | 'roll' | 'custom'>(null)
  const [giving, setGiving] = useState<string | null>(null)
  const set = (uid: string, p: Partial<EncounterLoot>) => onChange(items.map(x => (x.uid === uid ? { ...x, ...p } : x)))
  const add = (x: Omit<EncounterLoot, 'uid' | 'qty'> & { qty?: number }) => onChange([...items, { uid: newUid(), qty: 1, ...x }])
  return (
    <div className="loot-pane">
      <div className="pane-actions">
        <button className="btn btn-primary" onClick={() => setAdding('list')}>Dal manuale</button>
        <button className="btn btn-hope" onClick={() => setAdding('roll')}>Tira a caso</button>
        <button className="btn btn-ghost" onClick={() => setAdding('custom')}>Oggetto tuo o oro</button>
      </div>
      {items.length === 0 && <p className="empty">Prepara cosa troveranno i personaggi. Quando lo consegni a qualcuno, finisce nell’inventario della sua scheda.</p>}
      <ul className="loot-list">
        {items.map(l => {
          const d = lootOf(l)
          if (!d) return null
          return (
            <li key={l.uid} className={`loot-item k-${d.kind} ${l.given ? 'given' : ''}`}>
              <div className="li-top">
                <span className="li-kind">{KIND_LABEL[d.kind]}{d.n ? ` ${d.n}` : ''}</span>
                <b className="li-name">{d.name}</b>
                <Stepper value={l.qty} min={1} max={d.kind === 'gold' ? 99 : 5} onChange={qty => set(l.uid, { qty })} />
              </div>
              {d.text && <p className="li-text">{d.text}</p>}
              <div className="li-foot">
                {l.given
                  ? <span className="li-given">Consegnato a {l.given} <button className="link-btn" onClick={() => set(l.uid, { given: undefined })}>annulla</button></span>
                  : giving === l.uid
                    ? (
                      <span className="chip-grid">
                        {characters.length === 0 && <span className="hint">Nessun personaggio nella campagna.</span>}
                        {characters.map(c => <button key={c.id} className="chip" onClick={async () => { await onGive(l, c); set(l.uid, { given: c.name }); setGiving(null) }}>{c.name}</button>)}
                        <button className="link-btn" onClick={() => setGiving(null)}>annulla</button>
                      </span>
                    )
                    : <button className="btn btn-ghost small" onClick={() => setGiving(l.uid)}>Consegna a…</button>}
                <button className="link-btn danger-text" onClick={() => onChange(items.filter(x => x.uid !== l.uid))}>Togli</button>
              </div>
            </li>
          )
        })}
      </ul>
      {adding === 'list' && <LootSheet onClose={() => setAdding(null)} onAdd={(id, qty) => { add({ loot: id, qty }); setAdding(null) }} />}
      {adding === 'roll' && <LootRollSheet onClose={() => setAdding(null)} onAdd={id => add({ loot: id })} />}
      {adding === 'custom' && <CustomLootSheet onClose={() => setAdding(null)} onAdd={(c, qty) => { add({ custom: c, qty }); setAdding(null) }} />}
    </div>
  )
}

function LootSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (id: string, qty: number) => void }) {
  const [kind, setKind] = useState<LootKind>('item')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [qty, setQty] = useState(1)
  const shown = LOOT.filter(l => l.kind === kind && (!q || norm(l.name + ' ' + l.text).includes(norm(q))))
  return (
    <Sheet open onClose={onClose} title="Bottino del manuale" wide>
      <div className="seg">
        <button className={kind === 'item' ? 'sel' : ''} onClick={() => setKind('item')}>Oggetti</button>
        <button className={kind === 'consumable' ? 'sel' : ''} onClick={() => setKind('consumable')}>Consumabili</button>
      </div>
      <input className="best-search" type="search" placeholder="Cerca per nome o effetto" value={q} onChange={e => setQ(e.target.value)} />
      <p className="hint">Il numero è il risultato del tiro sulla tabella: più è alto, più l’oggetto è raro.</p>
      <ul className="best-list">
        {shown.map(l => (
          <li key={l.id} className={open === l.id ? 'open' : ''}>
            <button className="best-row" onClick={() => { setOpen(open === l.id ? null : l.id); setQty(1) }}>
              <span className="br-name"><span className="loot-n">{l.n}</span>{l.name}</span>
              <span className="br-meta">{rarityOf(l.n)}</span>
            </button>
            {open === l.id && (
              <div className="best-detail">
                <p className="bd-desc">{l.text}</p>
                <div className="bd-add">
                  <Stepper value={qty} min={1} max={5} onChange={setQty} />
                  <button className="btn btn-primary small" onClick={() => onAdd(l.id, qty)}>Aggiungi</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
/** Rarità indicativa: la fascia di dadi più bassa che può dare quel numero. */
function rarityOf(n: number) {
  if (n <= 12) return 'Comune'
  if (n <= 24) return 'Comune o non comune'
  if (n <= 36) return 'Non comune o raro'
  if (n <= 48) return 'Raro o leggendario'
  return 'Leggendario'
}

function LootRollSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (id: string) => void }) {
  const [kind, setKind] = useState<LootKind>('item')
  const [res, setRes] = useState<ReturnType<typeof rollLoot> | null>(null)
  const [added, setAdded] = useState(false)
  return (
    <Sheet open onClose={onClose} title="Bottino a caso">
      <div className="seg">
        <button className={kind === 'item' ? 'sel' : ''} onClick={() => { setKind('item'); setRes(null) }}>Oggetto</button>
        <button className={kind === 'consumable' ? 'sel' : ''} onClick={() => { setKind('consumable'); setRes(null) }}>Consumabile</button>
      </div>
      <p className="hint">Scegli la rarità: il manuale propone due tiri per ognuna, il secondo dà risultati più alti.</p>
      <div className="rarity-grid">
        {RARITIES.map(r => (
          <div key={r.id} className={`rarity r-${r.id}`}>
            <b>{r.name}</b>
            <span>
              {r.dice.map(n => <button key={n} className="chip" onClick={() => { setRes(rollLoot(kind, n)); setAdded(false) }}>{n}d12</button>)}
            </span>
          </div>
        ))}
      </div>
      {res && (
        <div className="loot-roll" key={res.rolls.join('-') + res.total}>
          <p className="lr-dice">{res.rolls.join(' + ')} = <b>{res.total}</b></p>
          <p className="lr-name">{res.loot.name}</p>
          <p className="li-text">{res.loot.text}</p>
          <button className="btn btn-primary" disabled={added} onClick={() => { onAdd(res.loot.id); setAdded(true) }}>{added ? 'Aggiunto allo scontro' : 'Aggiungi allo scontro'}</button>
        </div>
      )}
    </Sheet>
  )
}

function CustomLootSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (c: NonNullable<EncounterLoot['custom']>, qty: number) => void }) {
  const [kind, setKind] = useState<'item' | 'consumable' | 'gold'>('item')
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [qty, setQty] = useState(1)
  return (
    <Sheet open onClose={onClose} title="Bottino tuo">
      <div className="seg">
        {(['item', 'consumable', 'gold'] as const).map(k => <button key={k} className={kind === k ? 'sel' : ''} onClick={() => setKind(k)}>{KIND_LABEL[k]}</button>)}
      </div>
      {kind === 'gold' ? (
        <label className="field"><span>Manciate d’oro</span><Stepper value={qty} min={1} max={99} onChange={setQty} /></label>
      ) : (
        <>
          <label className="field"><span>Nome</span><input value={name} maxLength={80} onChange={e => setName(e.target.value)} placeholder="Chiave d’ossidiana" autoFocus /></label>
          <label className="field"><span>Effetto (facoltativo)</span><textarea rows={3} value={text} onChange={e => setText(e.target.value)} /></label>
        </>
      )}
      <button className="btn btn-primary wide" disabled={kind !== 'gold' && !name.trim()}
        onClick={() => onAdd({ kind, name: kind === 'gold' ? 'Manciate d’oro' : name.trim(), text: kind === 'gold' ? '' : text.trim() }, qty)}>Aggiungi</button>
    </Sheet>
  )
}

/** Testo da aggiungere all'inventario del PG (l'oro va nelle manciate). */
export function lootGift(l: EncounterLoot) {
  const d = lootOf(l)
  if (!d) return null
  if (d.kind === 'gold') return { gold: l.qty }
  return { line: `${d.name}${l.qty > 1 ? ` ×${l.qty}` : ''}${d.text ? `: ${d.text}` : ''}` }
}

/* ------------------------------------------------------------------ note */

export function NotesPane({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="notes-pane">
      <textarea className="enc-notes" value={value} maxLength={20000} onChange={e => onChange(e.target.value)}
        placeholder={'Cosa succede in questa scena, tattiche degli avversari, PNG presenti, indizi da far trovare…'} />
      <p className="hint">Si salvano da sole. Le vedi solo tu.</p>
    </div>
  )
}

/** Tiro di dadi generico dal testo di un ambiente. */
export function parseFormula(f: string) { return parseDice(f) }
export type { Roll }

/** Sul Tavolo del master: gli scontri pronti o in corso, da avviare con un tocco. */
export function ReadyEncounters({ campaignId }: { campaignId: string }) {
  const { be } = useApp()
  const [list, setList] = useState<Encounter[] | null>(null)
  useEffect(() => { be.listEncounters(campaignId).then(setList).catch(() => setList([])) }, [be, campaignId])
  const items = (list ?? []).filter(e => stageOf(e) !== 'concluso').sort((a, b) => (stageOf(a) === 'in_corso' ? -1 : 0) - (stageOf(b) === 'in_corso' ? -1 : 0))
  const open = (e: Encounter, start: boolean) => {
    try { sessionStorage.setItem('enc.open', e.id); if (start) sessionStorage.setItem('enc.start', '1') } catch { /* niente */ }
    go(`/c/${campaignId}/scontro`)
  }
  /** Termina uno scontro in corso dal Tavolo (es. i PG scappano): sparisce anche dalla vista dei giocatori. */
  async function end(e: Encounter) {
    await be.saveEncounter(campaignId, { id: e.id, stage: 'concluso' }).catch(() => {})
    const v = await be.getEncounterView(campaignId).catch(() => null)
    if (v?.encounter_id === e.id) await be.saveEncounterView(campaignId, { encounter_id: null, name: '', foes: [] }).catch(() => {})
    setList(l => (l ?? []).map(x => (x.id === e.id ? { ...x, stage: 'concluso' } : x)))
  }
  if (!list) return null
  return (
    <section className="panel ready-enc">
      <div className="section-head">
        <h2>Scontri</h2>
        <button className="btn btn-ghost small" onClick={() => go(`/c/${campaignId}/scontro`)}>Prepara</button>
      </div>
      {items.length === 0 && <p className="empty">Nessuno scontro pronto. Preparali prima della sessione e qui li avvii con un tocco.</p>}
      <ul>
        {items.slice(0, 5).map(e => (
          <li key={e.id}>
            <span><b>{e.name || 'Senza nome'}</b> <small className="hint">{stageOf(e) === 'in_corso' ? 'in corso' : `${e.units.length} avversari${e.start_fear != null ? `, Paura ${e.start_fear}` : ''}`}</small></span>
            {stageOf(e) === 'in_corso'
              ? <span className="btn-row tight">
                  <button className="btn btn-ghost small" onClick={() => open(e, false)}>Riprendi</button>
                  <button className="btn btn-ghost small" onClick={() => end(e)}>Termina</button>
                </span>
              : <button className="btn btn-hope small" onClick={() => open(e, true)}>Avvia</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
