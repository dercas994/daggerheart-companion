import { useState } from 'react'
import { COMPLICATIONS, CULTURES, complication, nameFor, npc, npcText, tavern, tavernText, TIER_LOOT, type ComplicationKind, type Culture, type NameStyle } from '../data/generators'
import { rollLoot, type LootKind } from '../data/loot'
import type { GmNoteKind } from '../lib/types'
import { Sheet, useToast } from './ui'

type Gen = 'png' | 'nomi' | 'taverna' | 'bottino' | 'complicazione'
const GEN_LABEL: Record<Gen, string> = { png: 'PNG', nomi: 'Nomi', taverna: 'Taverna', bottino: 'Bottino', complicazione: 'Complicazione' }

/** Generatori per il master: un tocco e c'è un PNG, una taverna, un bottino o una complicazione. */
export function Generators({ open, onClose, game, onSave }: {
  open: boolean; onClose: () => void; game: 'daggerheart' | 'wildsea' | 'totem' | 'kob'
  onSave: (kind: GmNoteKind, title: string, body: string) => Promise<void>
}) {
  const style: NameStyle = game === 'wildsea' ? 'mare' : game === 'totem' ? 'moderno' : 'fantasy'
  const gens: Gen[] = game === 'daggerheart' ? ['png', 'nomi', 'taverna', 'bottino', 'complicazione'] : game === 'wildsea' ? ['png', 'nomi', 'complicazione'] : ['png', 'nomi']
  const [gen, setGen] = useState<Gen>('png')
  return (
    <Sheet open={open} onClose={onClose} title="Generatori" wide>
      <div className="gen-tabs" role="tablist">
        {gens.map(g => <button key={g} role="tab" aria-selected={gen === g} className={`chip ${gen === g ? 'sel' : ''}`} onClick={() => setGen(g)}>{GEN_LABEL[g]}</button>)}
      </div>
      {gen === 'png' && <NpcGen style={style} onSave={onSave} />}
      {gen === 'nomi' && <NamesGen style={style} onSave={onSave} />}
      {gen === 'taverna' && <TavernGen onSave={onSave} />}
      {gen === 'bottino' && <LootGen onSave={onSave} />}
      {gen === 'complicazione' && <ComplicationGen onSave={onSave} />}
    </Sheet>
  )
}

type Save = (kind: GmNoteKind, title: string, body: string) => Promise<void>

function SaveBtn({ onSave, kind, title, body }: { onSave: Save; kind: GmNoteKind; title: string; body: string }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  return (
    <button className="btn btn-ghost small" disabled={busy} onClick={async () => {
      setBusy(true)
      try { await onSave(kind, title, body); toast({ text: `«${title}» salvato negli appunti` }) } finally { setBusy(false) }
    }}>Salva negli appunti</button>
  )
}

function CulturePick({ value, onChange }: { value: Culture | ''; onChange: (c: Culture | '') => void }) {
  return (
    <div className="chip-grid gen-cultures">
      <button className={`chip ${value === '' ? 'sel' : ''}`} onClick={() => onChange('')}>A caso</button>
      {(Object.keys(CULTURES) as Culture[]).map(c => <button key={c} className={`chip ${value === c ? 'sel' : ''}`} onClick={() => onChange(c)}>{CULTURES[c].label}</button>)}
    </div>
  )
}

function NpcGen({ style, onSave }: { style: NameStyle; onSave: Save }) {
  const [culture, setCulture] = useState<Culture | ''>('')
  const [p, setP] = useState(() => npc(style))
  const again = (c = culture) => setP(npc(style, c || undefined))
  return (
    <div className="gen-body">
      {style === 'fantasy' && <CulturePick value={culture} onChange={c => { setCulture(c); again(c) }} />}
      <article className="gen-card">
        <h3>{p.name}</h3>
        <p className="gen-sub">{p.origin}</p>
        <dl className="gen-dl">
          <dt>Mestiere</dt><dd>{p.job}</dd>
          <dt>Aspetto</dt><dd>{p.look}</dd>
          <dt>Modi</dt><dd>{p.manner}</dd>
          <dt>Vuole</dt><dd>{p.want}</dd>
          <dt>Segreto</dt><dd>{p.secret}</dd>
        </dl>
      </article>
      <div className="btn-row">
        <button className="btn btn-primary" onClick={() => again()}>Un altro</button>
        <SaveBtn onSave={onSave} kind="png" title={p.name} body={npcText(p)} />
      </div>
    </div>
  )
}

function NamesGen({ style, onSave }: { style: NameStyle; onSave: Save }) {
  const [culture, setCulture] = useState<Culture | ''>('')
  const make = (c = culture) => Array.from({ length: 8 }, () => nameFor(style, c || undefined))
  const [names, setNames] = useState(() => make())
  return (
    <div className="gen-body">
      {style === 'fantasy' && <CulturePick value={culture} onChange={c => { setCulture(c); setNames(make(c)) }} />}
      <ul className="gen-names">
        {names.map((n, i) => (
          <li key={i}>
            <span><b>{n.name}</b><small>{n.culture}</small></span>
            <SaveBtn onSave={onSave} kind="png" title={n.name} body={n.culture} />
          </li>
        ))}
      </ul>
      <button className="btn btn-primary" onClick={() => setNames(make())}>Altri nomi</button>
    </div>
  )
}

function TavernGen({ onSave }: { onSave: Save }) {
  const [t, setT] = useState(tavern)
  return (
    <div className="gen-body">
      <article className="gen-card">
        <h3>{t.name}</h3>
        <p className="gen-sub">Locanda {t.kind}</p>
        <dl className="gen-dl">
          <dt>Gestita da</dt><dd>{t.host}</dd>
          <dt>Specialità</dt><dd>{t.special}</dd>
          <dt>Particolarità</dt><dd>{t.feature}</dd>
          <dt>Si dice che</dt><dd>{t.rumor}</dd>
        </dl>
      </article>
      <div className="btn-row">
        <button className="btn btn-primary" onClick={() => setT(tavern())}>Un’altra</button>
        <SaveBtn onSave={onSave} kind="luogo" title={t.name} body={tavernText(t)} />
      </div>
    </div>
  )
}

function LootGen({ onSave }: { onSave: Save }) {
  const [tier, setTier] = useState(1)
  const [kind, setKind] = useState<LootKind>('item')
  const [res, setRes] = useState<ReturnType<typeof rollLoot> | null>(null)
  const t = TIER_LOOT[tier - 1]
  return (
    <div className="gen-body">
      <div className="chip-grid">
        {TIER_LOOT.map(x => <button key={x.tier} className={`chip ${tier === x.tier ? 'sel' : ''}`} onClick={() => setTier(x.tier)}>{x.label}</button>)}
      </div>
      <div className="chip-grid">
        <button className={`chip ${kind === 'item' ? 'sel' : ''}`} onClick={() => setKind('item')}>Oggetto</button>
        <button className={`chip ${kind === 'consumable' ? 'sel' : ''}`} onClick={() => setKind('consumable')}>Consumabile</button>
      </div>
      <p className="hint">{t.rarity}: si tirano {t.dice}d12 sulla tabella del bottino.</p>
      {res && (
        <article className="gen-card">
          <h3>{res.loot.name}</h3>
          <p className="gen-sub">Tiro {res.rolls.join(' + ')} = {res.total}</p>
          <p>{res.loot.text}</p>
        </article>
      )}
      <div className="btn-row">
        <button className="btn btn-hope" onClick={() => setRes(rollLoot(kind, t.dice))}>Tira {t.dice}d12</button>
        {res && <SaveBtn onSave={onSave} kind="nota" title={res.loot.name} body={`Bottino (${t.rarity.toLowerCase()}): ${res.loot.text}`} />}
      </div>
    </div>
  )
}

function ComplicationGen({ onSave }: { onSave: Save }) {
  const [k, setK] = useState<ComplicationKind | ''>('')
  const [c, setC] = useState(() => complication())
  return (
    <div className="gen-body">
      <div className="chip-grid">
        <button className={`chip ${k === '' ? 'sel' : ''}`} onClick={() => { setK(''); setC(complication()) }}>A caso</button>
        {(Object.keys(COMPLICATIONS) as ComplicationKind[]).map(x => <button key={x} className={`chip ${k === x ? 'sel' : ''}`} onClick={() => { setK(x); setC(complication(x)) }}>{COMPLICATIONS[x].label}</button>)}
      </div>
      <article className="gen-card">
        <p className="gen-sub">{c.label}</p>
        <h3 className="gen-plain">{c.text}</h3>
      </article>
      <div className="btn-row">
        <button className="btn btn-fear" onClick={() => setC(complication(k || undefined))}>Un’altra</button>
        <SaveBtn onSave={onSave} kind="trama" title={`Complicazione: ${c.label.toLowerCase()}`} body={c.text} />
      </div>
    </div>
  )
}
