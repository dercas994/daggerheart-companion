import { useEffect, useState } from 'react'
import { cannotUse, cardActions, resetUses, scaleMax, unstoppable, type CardAction } from '../lib/cardEffects'
import { CARDS, cardName } from '../data'
import type { Character } from '../lib/types'
import { hopeMax, thresholds, tierOf, damageMarks, massiveThreshold } from '../lib/rules'
import { Sheet, Stepper, useToast } from './ui'
import { RestMoveFx } from './Effects'
import { beastView } from '../lib/beast'

/** Si esce dalla Forma Bestiale segnando l'ultimo PF, o con un danno Maggiore se la forma è Fragile. */
function beastDrop(c: Character, hpAfter: number, severity = 0): Partial<Character> {
  const v = beastView(c.data.beastform)
  if (!v || !(hpAfter >= c.hp_max || (v.fragile && severity >= 2))) return {}
  const { beastform: _, ...rest } = c.data
  return { data: rest as Character['data'] }
}

/** Carte in dotazione che riducono il danno in arrivo tirando dei dadi (es. Sigillo Runico). */
export type Reducer = { card: { id: string; name: string }; action: CardAction }
export function damageReducers(c: Character): Reducer[] {
  const out: Reducer[] = []
  for (const id of c.data.loadout ?? []) {
    for (const a of cardActions(id, c.data)) {
      if (a.dice?.label !== 'Danno ridotto di') continue
      const card = CARDS.find(x => x.id === id)
      out.push({ card: { id, name: card ? cardName(card) : id }, action: a })
    }
  }
  return out
}

export function DamageSheet({ open, onClose, c, patch, onReduce }: {
  open: boolean; onClose: () => void; c: Character; patch: (p: Partial<Character>) => void
  /** Paga la carta, tira i dadi e restituisce di quanto si riduce il danno (null se non è andata). */
  onReduce?: (r: Reducer, n: number) => Promise<number | null>
}) {
  const toast = useToast()
  const [dmg, setDmg] = useState('')
  const [armorUse, setArmorUse] = useState(0)
  const [physical, setPhysical] = useState(true)
  const [cuts, setCuts] = useState<{ src: string; v: number }[]>([])
  const [busy, setBusy] = useState(false)
  const [units, setUnits] = useState<Record<string, number>>({})
  useEffect(() => { if (open) { setDmg(''); setArmorUse(0); setPhysical(true); setCuts([]); setUnits({}) } }, [open])
  const un = unstoppable(c)
  const [maj, sev] = thresholds(c.data, c.level)
  const incoming = parseInt(dmg, 10) || 0
  const cut = cuts.reduce((s, x) => s + x.v, 0)
  const n = Math.max(0, incoming - cut)
  const reducers = onReduce ? damageReducers(c) : []
  async function reduce(r: Reducer) {
    if (!onReduce) return
    const k = r.action.scale ? Math.max(1, units[r.card.id + r.action.id] ?? 1) : 1
    setBusy(true)
    try {
      const v = await onReduce(r, k)
      if (v != null) setCuts(x => [...x, { src: r.card.name, v }])
    } finally { setBusy(false) }
  }
  // Inarrestabile: i danni fisici scendono di una soglia
  const raw = damageMarks(n, maj, sev)
  const base = un && physical ? Math.max(0, raw - 1) : raw
  const armorLeft = c.armor_max - c.armor_marked
  // Valoroso (Guardiano), "Volontà di Ferro": contro i danni fisici si può marcare una Casella Armatura in più
  const ironWill = c.data.subclass_id === 'stalwart' || c.data.multiclass?.subclass_id === 'stalwart'
  const maxSlots = Math.min(armorLeft, ironWill ? 2 : 1)
  const used = Math.min(armorUse, maxSlots)
  const marks = Math.max(0, base - used)
  const names = ['nessun danno', 'Minore', 'Maggiore', 'Grave', 'Massiccio']

  return (
    <Sheet open={open} onClose={onClose} title="Subisci danno">
      <label className="field"><span>Danno ricevuto</span>
        <input type="number" inputMode="numeric" min={0} value={dmg} onChange={e => setDmg(e.target.value)} autoFocus className="big-input" />
      </label>
      <p className="hint">Soglie: Maggiore da {maj}, Grave da {sev}, Massiccio da {massiveThreshold(sev)} (4 PF).</p>
      {reducers.length > 0 && (
        <div className="reducers">
          <p className="field-title">Riduci il danno <small>(prima di segnare l’armatura)</small></p>
          {reducers.map(r => {
            const key = r.card.id + r.action.id
            const why = cannotUse(r.action, c, r.card.id)
            const max = r.action.scale ? scaleMax(r.action, c, r.card.id) : 1
            const k = Math.min(max, Math.max(1, units[key] ?? 1))
            const cost = [r.action.hope ? `${r.action.hope} Speranza` : '', r.action.stress ? `${r.action.stress} Stress` : '', r.action.scale ? `${k} getton${k === 1 ? 'e' : 'i'}` : ''].filter(Boolean).join(', ')
            const dice = r.action.scale ? `${k}${r.action.dice!.dice.replace(/^1/, '')}` : r.action.dice!.dice
            return (
              <div key={key} className="reducer">
                <div>
                  <b>{r.card.name}</b>
                  <span className="hint">{why ?? `Tira ${dice}${cost ? `, costa ${cost}` : ''}`}{r.action.exhaustOn && !why ? `. Con un ${r.action.exhaustOn} si esaurisce fino al riposo` : ''}</span>
                </div>
                {r.action.scale && max > 1 && <Stepper value={k} min={1} max={max} onChange={v => setUnits(u => ({ ...u, [key]: v }))} />}
                <button type="button" className="btn btn-hope small" disabled={!!why || busy || incoming <= 0} onClick={() => reduce(r)}>Tira {dice}</button>
              </div>
            )
          })}
          {cuts.length > 0 && <p className="notice">Danno {incoming}{cuts.map(x => ` − ${x.v} (${x.src})`).join('')} = <b>{n}</b></p>}
        </div>
      )}
      {un && (
        <label className="toggle"><input type="checkbox" checked={physical} onChange={e => setPhysical(e.target.checked)} /> Danno fisico: sei Inarrestabile, scende di una soglia</label>
      )}
      {maxSlots === 1 && (
        <label className="toggle"><input type="checkbox" checked={used === 1} onChange={e => setArmorUse(e.target.checked ? 1 : 0)} /> Marca una Casella Armatura per ridurre di una soglia ({armorLeft} disponibili)</label>
      )}
      {maxSlots === 2 && (
        <div className="field">
          <span className="hint">Caselle Armatura da marcare ({armorLeft} disponibili)</span>
          <div className="seg tight" role="radiogroup" aria-label="Caselle Armatura da marcare">
            {[0, 1, 2].map(k => (
              <button key={k} role="radio" aria-checked={used === k} className={used === k ? 'sel' : ''} onClick={() => setArmorUse(k)}>
                {k === 0 ? 'Nessuno' : k === 1 ? '1 casella, una soglia' : '2 caselle, due soglie'}
              </button>
            ))}
          </div>
          <p className="hint">La seconda casella è Volontà di Ferro del Valoroso: vale solo contro i danni fisici.</p>
        </div>
      )}
      <p className="damage-preview">
        {n > 0 ? <>Danno {names[base]}: segni <b>{marks}</b> PF{used > 0 ? ` e ${used} Armatura` : ''}</> : incoming > 0 ? 'Danno azzerato: non segni nulla' : 'Inserisci il danno'}
      </p>
      <button className="btn btn-primary" disabled={incoming <= 0 || busy} onClick={() => {
        const hpAfter = Math.min(c.hp_max, c.hp_marked + marks)
        const drop = beastDrop(c, hpAfter, marks)
        patch({ hp_marked: hpAfter, armor_marked: c.armor_marked + used, ...drop })
        if (drop.data) toast({ text: 'Esci dalla Forma Bestiale' })
        onClose()
      }}>Applica</button>
    </Sheet>
  )
}

/** Stress subito: se le caselle sono pieni, ogni Stress in più diventa un Punto Ferita. */
export function stressMarks(c: Character, n: number) {
  const free = Math.max(0, c.stress_max - c.stress_marked)
  const stress = Math.min(n, free)
  const hp = Math.min(n - stress, c.hp_max - c.hp_marked)
  return { stress, hp }
}

export function StressSheet({ open, onClose, c, patch, onOverflow }: { open: boolean; onClose: () => void; c: Character; patch: (p: Partial<Character>) => void; onOverflow?: (hp: number) => void }) {
  const toast = useToast()
  const [n, setN] = useState(1)
  useEffect(() => { if (open) setN(1) }, [open])
  const { stress, hp } = stressMarks(c, n)
  const free = c.stress_max - c.stress_marked
  return (
    <Sheet open={open} onClose={onClose} title="Subisci Stress">
      <div className="scale-pick">
        <Stepper value={n} min={1} max={12} onChange={setN} />
        <span className="hint">{free > 0 ? `${free} Stress liber${free === 1 ? "o" : "i"}` : 'Stress pieno'}</span>
      </div>
      <p className="damage-preview">
        {stress > 0 && <>Segni <b>{stress}</b> Stress</>}
        {stress > 0 && hp > 0 && ' e '}
        {hp > 0 && <>{stress > 0 ? 'per il resto ' : 'Stress pieno: '}segni <b>{hp}</b> PF</>}
        {stress === 0 && hp === 0 && 'Stress e Punti Ferita sono già tutti segnati'}
      </p>
      {hp > 0 && <p className="hint">Quando dovete marcare Stress ma è tutto segnato, marcate invece un Punto Ferita.</p>}
      <button className="btn btn-primary" disabled={stress + hp === 0} onClick={() => {
        patch({ stress_marked: c.stress_marked + stress, ...(hp ? { hp_marked: c.hp_marked + hp, ...beastDrop(c, c.hp_marked + hp) } : {}) })
        toast({ text: `${stress ? `+${stress} Stress` : ''}${stress && hp ? ', ' : ''}${hp ? `+${hp} PF` : ''}`, tone: hp ? 'error' : undefined })
        onClose()
        if (hp && onOverflow) onOverflow(hp)
      }}>Applica</button>
    </Sheet>
  )
}

const d4 = () => 1 + Math.floor(Math.random() * 4)

export function RestSheet({ open, onClose, c, patch, onLongRest, onShortRest }: { open: boolean; onClose: () => void; c: Character; patch: (p: Partial<Character>) => void; onLongRest?: () => void; onShortRest?: () => void }) {
  const toast = useToast()
  const [kind, setKind] = useState<'short' | 'long'>('short')
  const [used, setUsed] = useState<string[]>([])
  const [fx, setFx] = useState<{ id: string; key: number } | null>(null)
  useEffect(() => { if (open) setUsed([]) }, [open])
  const tier = tierOf(c.level)

  function move(id: string) {
    if (used.length >= 2) return
    const long = kind === 'long'
    const roll = d4() + tier
    let p: Partial<Character> = {}, text = ''
    if (id === 'wounds') { const v = long ? c.hp_marked : Math.min(roll, c.hp_marked); p = { hp_marked: c.hp_marked - v }; text = `Curi ${v} PF${long ? '' : ` (1d4+${tier} = ${roll})`}` }
    if (id === 'stress') { const v = long ? c.stress_marked : Math.min(roll, c.stress_marked); p = { stress_marked: c.stress_marked - v }; text = `Liberi ${v} Stress${long ? '' : ` (1d4+${tier} = ${roll})`}` }
    if (id === 'armor') { const v = long ? c.armor_marked : Math.min(roll, c.armor_marked); p = { armor_marked: c.armor_marked - v }; text = `Ripari ${v} Caselle Armatura${long ? '' : ` (1d4+${tier} = ${roll})`}` }
    if (id === 'prepare') { p = { hope: Math.min(hopeMax(c.data), c.hope + 1) }; text = '+1 Speranza' }
    patch(p)
    toast({ text, tone: 'hope' })
    setUsed(u => [...u, id])
    const key = Date.now()
    setFx({ id, key }); setTimeout(() => setFx(f => (f?.key === key ? null : f)), 1500)
  }

  const moves = [
    { id: 'wounds', label: 'Curare le ferite', desc: kind === 'short' ? 'Libera 1d4 + rango PF' : 'Libera tutti i PF' },
    { id: 'stress', label: 'Liberarsi dello stress', desc: kind === 'short' ? 'Libera 1d4 + rango Stress' : 'Libera tutto lo Stress' },
    { id: 'armor', label: 'Riparare l’armatura', desc: kind === 'short' ? 'Libera 1d4 + rango Caselle Armatura' : 'Libera tutte le Caselle Armatura' },
    { id: 'prepare', label: 'Prepararsi', desc: 'Guadagni 1 Speranza' },
  ]

  return (
    <Sheet open={open} onClose={onClose} title="Riposo">
      <div className="seg">
        <button type="button" className={kind === 'short' ? 'sel' : ''} onClick={() => { setKind('short'); setUsed([]) }}>Riposo breve</button>
        <button type="button" className={kind === 'long' ? 'sel' : ''} onClick={() => { setKind('long'); setUsed([]) }}>Riposo lungo</button>
      </div>
      <p className="hint">Scegli due mosse di riposo ({used.length}/2). {kind === 'short' ? 'Un riposo breve dura circa un’ora.' : 'Il master guadagna Paura quando il gruppo fa un riposo lungo: avvisalo.'}</p>
      <div className="move-list">
        {moves.map(m => (
          <button key={m.id} type="button" className={`list-item ${used.includes(m.id) ? 'sel' : ''}`} disabled={used.length >= 2} onClick={() => move(m.id)}>
            <span className="pick-title">{m.label}</span><span className="list-feats">{m.desc}</span>
          </button>
        ))}
      </div>
      <button className="btn btn-primary" onClick={() => {
        // le carte «una volta per riposo» tornano disponibili
        if (used.length > 0 && c.data.card_state) patch({ data: { ...c.data, card_state: resetUses(c.data, kind) } })
        if (kind === 'long' && used.length > 0 && onLongRest) onLongRest(); else if (kind === 'short' && used.length > 0 && onShortRest) onShortRest(); else onClose()
      }}>Fine del riposo</button>
      <RestMoveFx fx={fx} />
    </Sheet>
  )
}
