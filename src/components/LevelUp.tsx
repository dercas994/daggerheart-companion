import { useMemo, useState } from 'react'
import type { Character, SheetData, TraitKey } from '../lib/types'
import { TRAITS } from '../lib/types'
import { CARDS, CLASSES, cardName, className, domainName, getCard, getClass, getSubclass, IT } from '../data'
import { ADVANCEMENTS, evasion, fmt, MAX_LOADOUT, thresholds, tierOf } from '../lib/rules'
import { DomainCardView } from './CardView'
import { ErrorLine, Sheet } from './ui'

export function LevelUpSheet({ open, onClose, c, patch }: { open: boolean; onClose: () => void; c: Character; patch: (p: Partial<Character>) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={`${c.name}: livello ${c.level + 1}`} wide>
      <LevelUpForm c={c} onApply={p => { patch(p); onClose() }} keepUndo />
    </Sheet>
  )
}

/** Annulla l'ultimo passaggio di livello, se la scheda ne ha memoria. */
export function undoLevelUp(c: Pick<Character, 'data'>): Partial<Character> | null {
  const u = c.data.level_undo
  if (!u) return null
  return { level: u.level, hp_max: u.hp_max, stress_max: u.stress_max, data: { ...u.data } as SheetData }
}

export type LevelUpResult = Pick<Character, 'level' | 'hp_max' | 'stress_max' | 'data'>

/** Cosa spiega ogni avanzamento, in parole semplici. */
const ADV_HELP: Record<string, string> = {
  traits: 'Due tratti a scelta salgono di 1. Restano “marcati” fino al prossimo traguardo, quindi non puoi alzarli di nuovo prima.',
  hp: 'Una casella di Punti Ferita in più: reggi un colpo in più prima di cadere.',
  stress: 'Una casella di Stress in più: più margine per usare capacità e resistere alla pressione.',
  experience: 'Due Esperienze salgono di 1: aggiungono di più ai tiri in cui le usi.',
  card: 'Una carta dominio in più, oltre a quella che prendi comunque a ogni livello.',
  evasion: 'Evasione +1: ti colpiscono meno spesso.',
  subclass: 'La carta successiva della tua sottoclasse: da Base a Specializzazione, poi Maestria.',
  proficiency: 'Competenza +1: tiri un dado di danno in più con le armi. Occupa entrambe le scelte.',
  multiclass: 'Prendi un dominio e la sottoclasse base di un’altra classe. Occupa entrambe le scelte.',
}

type Step = 'traguardo' | 'avanzamenti' | 'carte' | 'riepilogo'
const STEP_LABEL: Record<Step, string> = { traguardo: 'Traguardo', avanzamenti: 'Avanzamenti', carte: 'Carte', riepilogo: 'Riepilogo' }

/**
 * Passaggio di livello guidato, un passo alla volta: traguardo di rango (ai livelli 2, 5, 8),
 * due avanzamenti, la nuova carta dominio (con scambio facoltativo), e un riepilogo prima
 * di confermare. Usato dalla scheda e dalla creazione di PG oltre il primo livello.
 */
export function LevelUpForm({ c, onApply, submitLabel, keepUndo }: {
  c: Pick<Character, 'level' | 'hp_max' | 'stress_max' | 'data'>; onApply: (r: LevelUpResult) => void; submitLabel?: string; keepUndo?: boolean
}) {
  const d = c.data
  const L = c.level + 1
  const T = tierOf(L)
  const newTier = T > tierOf(c.level)
  const achievement = L === 2 || L === 5 || L === 8
  const cls = getClass(d.class_id)!
  const steps: Step[] = [...(achievement ? ['traguardo' as Step] : []), 'avanzamenti', 'carte', 'riepilogo']

  const [step, setStep] = useState<Step>(steps[0])
  const [picks, setPicks] = useState<string[]>([])
  const [newExp, setNewExp] = useState('')
  const [traitUps, setTraitUps] = useState<TraitKey[]>([])
  const [expUps, setExpUps] = useState<number[]>([])
  const [cards, setCards] = useState<string[]>([])
  const [swapOut, setSwapOut] = useState('')
  const [swapIn, setSwapIn] = useState('')
  const [mc, setMc] = useState<{ class_id: string; domain: string; subclass_id: string }>({ class_id: '', domain: '', subclass_id: '' })
  const [err, setErr] = useState<string | null>(null)

  // ai traguardi dei livelli 5 e 8 i tratti marcati tornano liberi
  const markedNow = achievement && L !== 2 ? [] : d.marked_traits ?? []
  const usedThisTier = (id: string) => d.advancements.filter(a => tierOf(a.level) === T).flatMap(a => a.picks).filter(p => p === id).length
  const points = picks.reduce((s, id) => s + (ADVANCEMENTS.find(a => a.id === id)?.cost ?? 1), 0)
  const multiTaken = !!d.multiclass || d.advancements.some(a => a.picks.includes('multiclass'))
  const subTakenThisTier = usedThisTier('subclass') > 0 || picks.includes('subclass')

  function why(id: string): string | null {
    const a = ADVANCEMENTS.find(x => x.id === id)!
    if (a.minTier > T) return `dal rango ${a.minTier}`
    if (usedThisTier(id) + picks.filter(p => p === id).length >= a.slots) return 'già preso in questo rango'
    if (points + a.cost > 2) return points >= 2 ? null : 'vale 2 scelte'
    if (id === 'subclass' && d.subclass_tier === 'mastery') return 'hai già la Maestria'
    if (id === 'subclass' && (picks.includes('multiclass') || usedThisTier('multiclass') > 0)) return 'non insieme al multiclasse'
    if (id === 'multiclass' && multiTaken) return 'hai già una seconda classe'
    if (id === 'multiclass' && subTakenThisTier) return 'non insieme alla sottoclasse'
    return null
  }
  const available = (id: string) => !why(id) && points + (ADVANCEMENTS.find(a => a.id === id)?.cost ?? 1) <= 2

  const cardsNeeded = 1 + picks.filter(p => p === 'card').length
  const owned = new Set([...d.loadout, ...d.vault])
  const domains = [...cls.domains, ...(d.multiclass?.domain ? [d.multiclass.domain] : [])]
  const maxLevelFor = (dom: string) => (cls.domains.includes(dom) ? L : Math.ceil(L / 2))
  const pool = useMemo(() => CARDS.filter(x => domains.includes(x.domain) && x.level <= maxLevelFor(x.domain) && !owned.has(x.id)).sort((a, b) => b.level - a.level),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [L, d.multiclass?.domain])
  const [dom, setDom] = useState(domains[0])
  const ownedCards = [...owned].map(getCard).filter(Boolean) as NonNullable<ReturnType<typeof getCard>>[]
  const swapCard = getCard(swapOut)
  const swapPool = swapCard ? pool.filter(x => x.level <= swapCard.level && !cards.includes(x.id)) : []

  /** Applica le scelte: restituisce la scheda nuova oppure il primo problema da sistemare. */
  function compute(upTo: Step = 'riepilogo'): { r?: LevelUpResult; err?: string } {
    const order = steps.indexOf(upTo)
    const need = (s: Step) => steps.indexOf(s) >= 0 && steps.indexOf(s) <= order
    if (need('traguardo') && achievement && !newExp.trim()) return { err: 'Dai un nome alla nuova Esperienza.' }
    if (need('avanzamenti')) {
      if (points !== 2) return { err: 'Scegli avanzamenti per un totale di 2.' }
      if (picks.includes('traits') && traitUps.length !== 2 * picks.filter(p => p === 'traits').length) return { err: 'Scegli i tratti da aumentare.' }
      if (picks.includes('experience') && expUps.length !== Math.min(2, d.experiences.length)) return { err: 'Scegli due Esperienze da aumentare.' }
      if (picks.includes('multiclass') && !(mc.class_id && mc.domain && mc.subclass_id)) return { err: 'Completa le scelte del multiclasse.' }
    }
    if (need('carte')) {
      if (cards.length !== cardsNeeded) return { err: cardsNeeded === 1 ? 'Scegli la nuova carta dominio.' : `Scegli ${cardsNeeded} carte dominio.` }
      if (swapOut && !swapIn) return { err: 'Scegli la carta da prendere al posto di quella che scambi, oppure annulla lo scambio.' }
    }
    if (upTo !== 'riepilogo') return {}

    const { level_undo: _old, ...base } = d
    const nd: SheetData = structuredClone(base) as SheetData
    let hp = c.hp_max, stress = c.stress_max
    if (achievement) {
      nd.experiences = [...nd.experiences, { name: newExp.trim(), bonus: 2 }]
      nd.proficiency += 1
      if (L === 5 || L === 8) nd.marked_traits = []
    }
    for (const p of picks) {
      if (p === 'hp') hp = Math.min(12, hp + 1)
      if (p === 'stress') stress = Math.min(12, stress + 1)
      if (p === 'evasion') nd.evasion_bonus += 1
      if (p === 'proficiency') nd.proficiency += 1
      if (p === 'subclass') nd.subclass_tier = nd.subclass_tier === 'foundation' ? 'specialization' : 'mastery'
    }
    for (const t of traitUps) { nd.traits[t] += 1; nd.marked_traits = [...nd.marked_traits, t] }
    for (const i of expUps) nd.experiences[i] = { ...nd.experiences[i], bonus: nd.experiences[i].bonus + 1 }
    if (picks.includes('multiclass')) nd.multiclass = mc
    if (swapOut && swapIn) {
      nd.loadout = nd.loadout.map(x => (x === swapOut ? swapIn : x))
      nd.vault = nd.vault.map(x => (x === swapOut ? swapIn : x))
    }
    for (const id of cards) {
      if (nd.loadout.length < MAX_LOADOUT) nd.loadout.push(id); else nd.vault.push(id)
    }
    nd.advancements = [...nd.advancements, { level: L, picks }]
    if (keepUndo) nd.level_undo = { level: c.level, hp_max: c.hp_max, stress_max: c.stress_max, data: base }
    return { r: { level: L, hp_max: hp, stress_max: stress, data: nd } }
  }

  const idx = steps.indexOf(step)
  function next() {
    const x = compute(step)
    if (x.err) return setErr(x.err)
    setErr(null)
    setStep(steps[idx + 1])
  }
  function back() { setErr(null); setStep(steps[idx - 1]) }
  function confirm() {
    const x = compute()
    if (x.err || !x.r) return setErr(x.err ?? 'Qualcosa non torna.')
    onApply(x.r)
  }

  const toggle = <V,>(arr: V[], v: V, max: number) => (arr.includes(v) ? arr.filter(x => x !== v) : arr.length < max ? [...arr, v] : arr)
  const unmarked = TRAITS.filter(t => !markedNow.includes(t))
  const mcClass = getClass(mc.class_id)

  return (
    <div className="lvl">
      <ol className="lvl-steps" aria-label="Passi">
        {steps.map((s, i) => (
          <li key={s} className={`${s === step ? 'on' : ''} ${i < idx ? 'done' : ''}`} aria-current={s === step ? 'step' : undefined}>
            <span className="lvl-dot">{i < idx ? '✓' : i + 1}</span><span>{STEP_LABEL[s]}</span>
          </li>
        ))}
      </ol>

      {step === 'traguardo' && (
        <section className="lvl-step">
          <h3>{newTier ? `Entri nel rango ${T}` : 'Traguardo'}</h3>
          <p className="lvl-why">Ai livelli 2, 5 e 8 il personaggio compie un salto: la <b>Competenza sale di 1</b> e ottieni <b>una nuova Esperienza a +2</b>{L !== 2 ? '. In più i tratti marcati tornano liberi: potrai alzarli di nuovo' : ''}.</p>
          <label className="field"><span>La nuova Esperienza</span>
            <input value={newExp} maxLength={60} onChange={e => setNewExp(e.target.value)} placeholder="Per esempio: Ho fatto da guida nelle Terre Morte" autoFocus />
          </label>
          <p className="hint">Un’Esperienza racconta qualcosa che il personaggio ha imparato o vissuto, e dà +2 ai tiri in cui conta. Pensala a partire da quello che è successo nelle ultime sessioni.</p>
        </section>
      )}

      {step === 'avanzamenti' && (
        <section className="lvl-step">
          <h3>Due avanzamenti <small>{points}/2</small></h3>
          <p className="lvl-why">Scegli due miglioramenti dalla lista del rango {T}. Puoi prendere lo stesso due volte se ha più caselle libere. Quelli che valgono doppio occupano entrambe le scelte.</p>
          <div className="lvl-advs">
            {ADVANCEMENTS.filter(a => a.minTier <= T).map(a => {
              const count = picks.filter(p => p === a.id).length
              const block = why(a.id)
              const can = available(a.id)
              return (
                <div key={a.id} className={`lvl-adv ${count ? 'sel' : ''} ${!can && !count ? 'off' : ''}`}>
                  <div className="lvl-adv-text">
                    <b>{a.label}</b>
                    <span>{ADV_HELP[a.id]}</span>
                    {block && !count && <em>{block}</em>}
                  </div>
                  <div className="adv-btns">
                    {count > 0 && <button type="button" className="btn btn-ghost small" aria-label={`Togli ${a.label}`} onClick={() => { const i = picks.indexOf(a.id); setPicks(picks.filter((_, j) => j !== i)); if (a.id === 'traits') setTraitUps([]); if (a.id === 'experience') setExpUps([]) }}>−</button>}
                    {count > 0 && <b>{count}</b>}
                    <button type="button" className="btn btn-ghost small" aria-label={`Scegli ${a.label}`} disabled={!can} onClick={() => setPicks([...picks, a.id])}>+</button>
                  </div>
                </div>
              )
            })}
          </div>

          {picks.includes('traits') && (
            <div className="lvl-sub">
              <p className="field-title">Quali tratti alzi? <small>{traitUps.length}/{2 * picks.filter(p => p === 'traits').length}</small></p>
              <div className="chip-grid">
                {unmarked.map(t => (
                  <button key={t} type="button" className={`chip ${traitUps.includes(t) ? 'sel hope' : ''}`}
                    onClick={() => setTraitUps(toggle(traitUps, t, 2 * picks.filter(p => p === 'traits').length))}>
                    <span>{IT.traits[t]}</span><b>{fmt(d.traits[t])}{traitUps.includes(t) ? ` → ${fmt(d.traits[t] + 1)}` : ''}</b>
                  </button>
                ))}
              </div>
              {markedNow.length > 0 && <p className="hint">Marcati, non disponibili fino al prossimo traguardo: {markedNow.map(t => IT.traits[t]).join(', ')}.</p>}
            </div>
          )}

          {picks.includes('experience') && (
            <div className="lvl-sub">
              <p className="field-title">Quali Esperienze alzi? <small>{expUps.length}/2</small></p>
              <div className="chip-grid">
                {d.experiences.map((e, i) => (
                  <button key={i} type="button" className={`chip ${expUps.includes(i) ? 'sel hope' : ''}`} onClick={() => setExpUps(toggle(expUps, i, 2))}>
                    <span>{e.name}</span><b>{fmt(e.bonus)}{expUps.includes(i) ? ` → ${fmt(e.bonus + 1)}` : ''}</b>
                  </button>
                ))}
              </div>
            </div>
          )}

          {picks.includes('multiclass') && (
            <div className="lvl-sub panel detail">
              <h3>Multiclasse</h3>
              <div className="two-col">
                <label className="field"><span>Classe</span>
                  <select value={mc.class_id} onChange={e => setMc({ class_id: e.target.value, domain: '', subclass_id: '' })}>
                    <option value="">Scegli</option>
                    {CLASSES.filter(x => x.id !== cls.id).map(x => <option key={x.id} value={x.id}>{className(x.id)}</option>)}
                  </select>
                </label>
                {mcClass && (
                  <label className="field"><span>Dominio</span>
                    <select value={mc.domain} onChange={e => setMc({ ...mc, domain: e.target.value })}>
                      <option value="">Scegli</option>
                      {mcClass.domains.map(x => <option key={x} value={x}>{domainName(x)}</option>)}
                    </select>
                  </label>
                )}
                {mcClass && (
                  <label className="field"><span>Sottoclasse (base)</span>
                    <select value={mc.subclass_id} onChange={e => setMc({ ...mc, subclass_id: e.target.value })}>
                      <option value="">Scegli</option>
                      {mcClass.subclasses.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </label>
                )}
              </div>
              <p className="hint">Dal dominio della seconda classe potrai prendere carte fino a metà del tuo livello.</p>
            </div>
          )}
        </section>
      )}

      {step === 'carte' && (
        <section className="lvl-step">
          <h3>{cardsNeeded === 1 ? 'La nuova carta dominio' : `${cardsNeeded} nuove carte dominio`} <small>{cards.length}/{cardsNeeded}</small></h3>
          <p className="lvl-why">A ogni livello prendi una carta dei tuoi domini, di livello {L} o inferiore{picks.includes('card') ? ', più quella dell’avanzamento' : ''}. Se la mano (5 carte) è piena, la nuova va nel deposito.</p>
          <div className="seg">
            {domains.map(x => <button key={x} type="button" className={dom === x ? 'sel' : ''} onClick={() => setDom(x)}>{domainName(x)}</button>)}
          </div>
          <div className="card-grid">
            {pool.filter(x => x.domain === dom && x.id !== swapIn).map(card => (
              <DomainCardView key={card.id} card={card} selected={cards.includes(card.id)} dim={!cards.includes(card.id) && cards.length >= cardsNeeded}
                onClick={() => setCards(toggle(cards, card.id, cardsNeeded))} />
            ))}
          </div>

          <details className="lvl-swap" open={!!swapOut}>
            <summary>Vuoi anche scambiare una carta che hai già?</summary>
            <p className="hint">Facoltativo: puoi cambiare una tua carta dominio con un’altra di livello uguale o inferiore.</p>
            <label className="field"><span>Carta da cambiare</span>
              <select value={swapOut} onChange={e => { setSwapOut(e.target.value); setSwapIn('') }}>
                <option value="">Nessuna</option>
                {ownedCards.sort((a, b) => a.level - b.level).map(x => <option key={x.id} value={x.id}>{cardName(x)} (liv. {x.level}, {domainName(x.domain)})</option>)}
              </select>
            </label>
            {swapCard && (
              <>
                <p className="field-title">Al suo posto <small>livello {swapCard.level} o inferiore</small></p>
                <div className="card-grid">
                  {swapPool.map(card => (
                    <DomainCardView key={card.id} card={card} selected={swapIn === card.id} dim={!!swapIn && swapIn !== card.id} onClick={() => setSwapIn(swapIn === card.id ? '' : card.id)} />
                  ))}
                </div>
              </>
            )}
          </details>
        </section>
      )}

      {step === 'riepilogo' && <Summary c={c} r={compute().r} picks={picks} cards={cards} swap={swapOut && swapIn ? [swapOut, swapIn] : null} />}

      <ErrorLine error={err} />
      <div className="btn-row lvl-nav">
        {idx > 0 && <button className="btn btn-ghost" onClick={back}>Indietro</button>}
        {step !== 'riepilogo'
          ? <button className="btn btn-primary" onClick={next}>Avanti</button>
          : <button className="btn btn-primary" onClick={confirm}>{submitLabel ?? `Passa al livello ${L}`}</button>}
      </div>
    </div>
  )
}

/** Prima e dopo, per controllare tutto prima di confermare. */
function Summary({ c, r, picks, cards, swap }: { c: Pick<Character, 'level' | 'hp_max' | 'stress_max' | 'data'>; r?: LevelUpResult; picks: string[]; cards: string[]; swap: [string, string] | null }) {
  if (!r) return null
  const a = c.data, b = r.data
  const [m1, s1] = thresholds(a, c.level), [m2, s2] = thresholds(b, r.level)
  const rows: [string, string, string][] = [
    ['Livello', String(c.level), String(r.level)],
    ...(tierOf(r.level) > tierOf(c.level) ? [['Rango', String(tierOf(c.level)), String(tierOf(r.level))] as [string, string, string]] : []),
    ['Competenza', String(a.proficiency), String(b.proficiency)],
    ['Punti Ferita', String(c.hp_max), String(r.hp_max)],
    ['Stress', String(c.stress_max), String(r.stress_max)],
    ['Evasione', String(evasion(a)), String(evasion(b))],
    ['Soglie di danno', `${m1} / ${s1}`, `${m2} / ${s2}`],
    ...TRAITS.filter(t => a.traits[t] !== b.traits[t]).map(t => [IT.traits[t], fmt(a.traits[t]), fmt(b.traits[t])] as [string, string, string]),
    ...b.experiences.map((e, i) => [e.name, a.experiences[i] ? fmt(a.experiences[i].bonus) : 'nuova', fmt(e.bonus)] as [string, string, string]).filter(x => x[1] !== x[2]),
  ]
  if (a.subclass_tier !== b.subclass_tier) {
    const label = { foundation: 'Base', specialization: 'Specializzazione', mastery: 'Maestria' } as const
    rows.push([getSubclass(a.class_id, a.subclass_id)?.name ?? 'Sottoclasse', label[a.subclass_tier], label[b.subclass_tier]])
  }
  return (
    <section className="lvl-step">
      <h3>Riepilogo</h3>
      <p className="lvl-why">Controlla che sia tutto giusto. Se ti accorgi di un errore dopo, dalla scheda puoi annullare questo passaggio di livello.</p>
      <table className="lvl-sum">
        <tbody>
          {rows.map(([k, x, y]) => (
            <tr key={k} className={x !== y ? 'chg' : ''}><th scope="row">{k}</th><td>{x}</td><td aria-hidden="true">{x !== y ? '→' : ''}</td><td>{y}</td></tr>
          ))}
        </tbody>
      </table>
      {b.multiclass && !a.multiclass && <p>Seconda classe: <b>{className(b.multiclass.class_id)}</b>, dominio {domainName(b.multiclass.domain)}.</p>}
      <p>Nuove carte: {cards.map(id => getCard(id)).filter(Boolean).map(x => <b key={x!.id} className="lvl-card">{cardName(x!)}</b>)}</p>
      {swap && <p>Scambio: <b className="lvl-card">{cardName(getCard(swap[0])!)}</b> diventa <b className="lvl-card">{cardName(getCard(swap[1])!)}</b></p>}
      {picks.length > 0 && <p className="hint">Avanzamenti scelti: {picks.map(p => ADVANCEMENTS.find(x => x.id === p)?.label).join('; ')}.</p>}
    </section>
  )
}
