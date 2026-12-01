import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../App'
import type { SheetData, TraitKey } from '../lib/types'
import { TRAITS } from '../lib/types'
import {
  ANCESTRIES, ARMOR, CARDS, cardName, CLASSES, COMMUNITIES, WEAPONS, className, domainName, DOMAIN_COLOR, getAncestry, getArmor,
  getClass, getCommunity, getSubclass, getWeapon, IT,
} from '../data'
import { ADVANCEMENTS, ancestryMods, armorScore, emptySheet, evasion, fmt, thresholds, tierOf, TRAIT_ARRAY, weaponDamage } from '../lib/rules'
import { go } from '../lib/router'
import { ErrorLine, Spinner, useAsync } from '../components/ui'
import { useDraft } from '../lib/draft'
import { TopBar } from '../components/TopBar'
import { DomainCardView, FeatureList } from '../components/CardView'
import { AccentPicker, PortraitPicker } from '../components/Portrait'
import { LevelUpForm, type LevelUpResult } from '../components/LevelUp'
import { firstSentence, SUGGESTED_TRAITS } from '../data/suggested'
import { Stepper } from '../components/ui'

const CORE = ['Classe', 'Sottoclasse', 'Origine', 'Comunità', 'Tratti', 'Equipaggiamento', 'Esperienze', 'Carte dominio'] as const

/** Cosa si fa in ogni passaggio, in breve, come nel manuale. */
const HELP: Record<string, string> = {
  Classe: 'La classe è il ruolo del personaggio: decide i due domini delle carte, Evasione e Punti Ferita di partenza. Scegli prima il livello di partenza: se il master vi fa iniziare più in alto, la procedura aggiunge un passaggio per ogni livello.',
  Sottoclasse: 'La sottoclasse è il tuo modo di interpretare la classe. Per gli incantatori decide anche il tratto da incantatore.',
  Origine: 'L’origine è il tuo popolo: dà due privilegi. Con l’origine mista prendi il primo da un popolo e il secondo da un altro.',
  Comunità: 'La comunità è il luogo e la cultura in cui sei cresciuto: dà un privilegio.',
  Tratti: 'Assegna i sei modificatori ai tratti. Metti i più alti in quello che il personaggio fa meglio, e il tratto da incantatore se ne hai uno.',
  Equipaggiamento: 'Scegli un’arma primaria, se vuoi una secondaria, e un’armatura. Ai livelli più alti puoi prendere equipaggiamento del tuo rango.',
  Esperienze: 'Due Esperienze a +2 che raccontano chi sei. Spendi una Speranza per aggiungerne il bonus a un tiro in cui contano.',
  'Carte dominio': 'Scegli due carte di livello 1 dai domini della tua classe.',
  Livello: 'Come quando si sale di livello giocando: scegli due avanzamenti e una nuova carta dominio. Le soglie salgono da sole; ai livelli 2, 5 e 8 arrivano anche Competenza e una nuova Esperienza.',
  Dettagli: 'Nome, aspetto, passato e legami. Le domande della classe ti aiutano a trovare spunti.',
}

type Leveled = LevelUpResult

export function WizardPage({ campaignId }: { campaignId: string }) {
  const [solo, setSolo] = useState(false)
  const { be } = useApp()
  useEffect(() => { be.getCampaign(campaignId).then(c => setSolo(!!c.solo)).catch(() => {}) }, [be, campaignId])
  const [step, setStep] = useState(0)
  const [d, setD] = useState<SheetData>(() => emptySheet())
  const [name, setName] = useState('')
  const [portrait, setPortrait] = useState<{ blob: Blob; url: string } | null>(null)
  const [startLevel, setStartLevel] = useState(1)
  // risultati dei passaggi di livello già fatti (indice 0 = livello 2)
  const [ups, setUps] = useState<Leveled[]>([])
  const save = useAsync()
  const draft = useDraft(be, campaignId, 'daggerheart', { step, d, name, startLevel, ups }, name, s => {
    setD({ ...emptySheet(), ...s.d }); setName(s.name ?? ''); setStartLevel(s.startLevel ?? 1); setUps(s.ups ?? []); setStep(s.step ?? 0)
  })
  const set = (p: Partial<SheetData>) => setD(x => ({ ...x, ...p }))
  // cambiare una scelta del livello 1 invalida i passaggi di livello già fatti
  const setCore = (p: Partial<SheetData>) => { set(p); setUps([]) }

  const levelSteps = Array.from({ length: startLevel - 1 }, (_, i) => `Livello ${i + 2}`)
  const STEPS = [...CORE, ...levelSteps, 'Dettagli']
  const DETAILS = STEPS.length - 1

  const cls = getClass(d.class_id)
  const coreValid = [
    !!cls,
    !!getSubclass(d.class_id, d.subclass_id),
    d.ancestry_id === 'mixed' ? !!(d.mixed?.[0] && d.mixed?.[1]) : !!d.ancestry_id,
    !!d.community_id,
    [...Object.values(d.traits)].sort((a, b) => b - a).join() === TRAIT_ARRAY.join(),
    !!d.primary_weapon_id && !!d.armor_id,
    d.experiences.every(e => e.name.trim()),
    d.loadout.length === 2,
  ]
  const valid = [...coreValid, ...levelSteps.map((_, i) => ups.length > i), name.trim().length > 0]

  /** Il personaggio al livello 1, prima degli avanzamenti. */
  function base(): Leveled {
    const mods = ancestryMods(d)
    return { level: 1, hp_max: (cls?.hp ?? 6) + mods.hp, stress_max: 6, data: { ...d, hope_max: 6 + mods.hope } }
  }
  const current = (): Leveled => ups[ups.length - 1] ?? base()

  function changeLevel(n: number) {
    setStartLevel(n)
    setUps(u => u.slice(0, n - 1))
  }

  async function create() {
    const f = current()
    // i dettagli (aspetto, passato, colori) si scrivono dopo i livelli: li prendo dalla bozza
    const data: SheetData = { ...f.data, pronouns: d.pronouns, accent: d.accent, accent2: d.accent2, description: d.description, background: d.background, connections: d.connections }
    const created = await save.run(() => be.createCharacter({
      campaign_id: campaignId, name: name.trim(), level: f.level,
      hp_max: f.hp_max, hp_marked: 0, stress_max: f.stress_max, stress_marked: 0, hope: 2,
      armor_max: armorScore(data), armor_marked: 0, data,
    }))
    if (created) draft.finish()
    if (created && portrait) {
      // il ritratto si carica dopo, perché serve l'id del personaggio
      try {
        const url = await be.uploadPortrait(campaignId, created.id, portrait.blob)
        await be.updateCharacter(created.id, { data: { ...created.data, portrait_url: url } })
      } catch { /* il PG è creato comunque: il ritratto si può aggiungere da Modifica */ }
    }
    if (created) go(`/pg/${created.id}`)
  }

  const label = STEPS[step]
  // la barra dei passaggi scorre fino a quello corrente (sul telefono non stanno tutti)
  useEffect(() => { document.querySelector('.steps li.cur')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }, [step])
  const levelIdx = step >= CORE.length && step < DETAILS ? step - CORE.length : -1

  if (!draft.ready) return <div className="center-screen"><Spinner /></div>
  return (
    <>
      <TopBar title={solo ? 'Nuova scheda personale' : 'Nuovo personaggio'} back={solo ? '#/dh' : `#/c/${campaignId}`} />
      <main className="page wizard">
        <ol className="steps" aria-label="Passaggi">
          {STEPS.map((s, i) => (
            <li key={s} className={`${i === step ? 'cur' : ''} ${valid[i] ? 'ok' : ''}`}>
              <button type="button" disabled={i > 0 && !valid.slice(0, i).every(Boolean)} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
                <span className="step-n">{i + 1}</span><span className="step-l">{s}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="wizard-body">
          {(HELP[label] ?? (levelIdx >= 0 ? HELP.Livello : '')) && <p className="wizard-help">{HELP[label] ?? HELP.Livello}</p>}
          {step === 0 && (
            <div className="panel start-level">
              <div>
                <b>Livello di partenza</b>
                <small>Rango {tierOf(startLevel)}{startLevel > 1 ? `: dopo le scelte base farai ${startLevel - 1} passagg${startLevel === 2 ? 'io' : 'i'} di livello` : ''}</small>
              </div>
              <Stepper value={startLevel} min={1} max={10} onChange={changeLevel} />
            </div>
          )}
          {step === 0 && <StepClass d={d} set={setCore} />}
          {step === 1 && cls && <StepSubclass d={d} set={setCore} />}
          {step === 2 && <StepAncestry d={d} set={setCore} />}
          {step === 3 && <StepCommunity d={d} set={setCore} />}
          {step === 4 && <StepTraits d={d} set={setCore} />}
          {step === 5 && <StepGear d={d} set={setCore} level={startLevel} />}
          {step === 6 && <StepExperiences d={d} set={setCore} />}
          {step === 7 && <StepCards d={d} set={setCore} />}
          {levelIdx >= 0 && (
            ups.length > levelIdx
              ? <LevelDone r={ups[levelIdx]} prev={ups[levelIdx - 1] ?? base()} onRedo={() => setUps(ups.slice(0, levelIdx))} />
              : <>
                <h2>Livello {levelIdx + 2}</h2>
                <LevelUpForm key={levelIdx} c={current()} submitLabel={levelIdx + 2 < startLevel ? `Conferma e vai al livello ${levelIdx + 3}` : 'Conferma il livello'}
                  onApply={r => { setUps([...ups.slice(0, levelIdx), r]); setStep(s => s + 1) }} />
              </>
          )}
          {step === DETAILS && <StepDetails d={d} set={set} name={name} setName={setName} portrait={portrait?.url} setPortrait={(blob, url) => setPortrait(blob ? { blob, url } : null)} level={current()} />}
        </div>

        <ErrorLine error={save.error} />
        <div className="wizard-nav">
          <button className="btn btn-ghost" disabled={step === 0} onClick={() => setStep(s => s - 1)}>Indietro</button>
          {step < DETAILS
            // nei passaggi di livello si va avanti con il pulsante di conferma del livello
            ? (levelIdx >= 0 && ups.length <= levelIdx ? null
              : <button className="btn btn-primary" disabled={!valid[step]} onClick={() => setStep(s => s + 1)}>Avanti: {STEPS[step + 1]}</button>)
            : <button className="btn btn-primary" disabled={!valid.every(Boolean) || save.busy} onClick={create}>Crea il personaggio</button>}
        </div>
      </main>
    </>
  )
}

/** Riepilogo di un passaggio di livello già fatto. */
function LevelDone({ r, prev, onRedo }: { r: Leveled; prev: Leveled; onRedo: () => void }) {
  const adv = r.data.advancements[r.data.advancements.length - 1]
  const newCards = [...r.data.loadout, ...r.data.vault].filter(id => ![...prev.data.loadout, ...prev.data.vault].includes(id))
  const newExp = r.data.experiences.slice(prev.data.experiences.length)
  return (
    <div className="panel detail">
      <h3>Livello {r.level} fatto</h3>
      <ul className="level-done">
        {adv?.picks.length ? <li>Avanzamenti: {adv.picks.map(p => ADV_LABEL(p)).join(', ')}</li> : null}
        {newExp.map(e => <li key={e.name}>Nuova Esperienza: {e.name} {fmt(e.bonus)}</li>)}
        {newCards.length > 0 && <li>Carte: {newCards.map(id => (() => { const c = CARDS.find(x => x.id === id); return c ? cardName(c) : id })()).join(', ')}</li>}
        <li>PF {r.hp_max}, Stress {r.stress_max}, Competenza {r.data.proficiency}</li>
      </ul>
      <button type="button" className="btn btn-ghost small" onClick={onRedo}>Rifai da questo livello</button>
    </div>
  )
}

type StepProps = { d: SheetData; set: (p: Partial<SheetData>) => void }

function StepClass({ d, set }: StepProps) {
  return (
    <>
      <h2>Scegli la classe</h2>
      <div className="pick-grid">
        {CLASSES.map(c => (
          <button key={c.id} type="button" className={`pick ${d.class_id === c.id ? 'sel' : ''}`}
            onClick={() => set({ class_id: c.id, subclass_id: '', loadout: [], primary_weapon_id: '', secondary_weapon_id: '' })}>
            <span className="pick-title">{className(c.id)}</span>
            <span className="pick-desc clamp">{firstSentence(c.description)}</span>
            <span className="pick-domains">
              {c.domains.map(x => <span key={x} className="dom-tag" style={{ ['--dom' as any]: DOMAIN_COLOR[x] }}>{domainName(x)}</span>)}
            </span>
            <span className="pick-stats">Evasione {c.evasion}, PF {c.hp}</span>
          </button>
        ))}
      </div>
      {getClass(d.class_id) && <ClassDetail id={d.class_id} />}
      <ScrollToDetail dep={d.class_id} />
    </>
  )
}

/** Dopo una scelta porta in vista il riquadro con i dettagli (sul telefono è sotto la griglia). */
function ScrollToDetail({ dep }: { dep: string }) {
  const [first, setFirst] = useState(dep)
  useEffect(() => {
    if (!dep || dep === first) return
    setFirst(dep)
    document.querySelector('.wizard-body .panel.detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [dep])
  return null
}

function ClassDetail({ id }: { id: string }) {
  const c = getClass(id)!
  return (
    <div className="panel detail">
      <h3>{className(c.id)}</h3>
      <p className="lore">{c.description}</p>
      <p className="class-facts">Evasione {c.evasion}, Punti Ferita {c.hp}. Domini: {c.domains.map(domainName).join(' e ')}.</p>
      {SUGGESTED_TRAITS[c.id] && <p className="class-facts">Tratti consigliati: {traitsLine(SUGGESTED_TRAITS[c.id].traits)}</p>}
      <p className="field-title">Privilegio della Speranza</p>
      <FeatureList items={[c.hope_feature]} />
      <p className="field-title">Privilegi di classe</p>
      <FeatureList items={c.features} />
      <p className="hint">Oggetti di classe: {c.items}</p>
    </div>
  )
}

function StepSubclass({ d, set }: StepProps) {
  const c = getClass(d.class_id)!
  return (
    <>
      <h2>Sottoclasse di {className(c.id)}</h2>
      <div className="sub-grid">
        {c.subclasses.map(s => (
          <button key={s.id} type="button" className={`pick big ${d.subclass_id === s.id ? 'sel' : ''}`} onClick={() => set({ subclass_id: s.id })}>
            <span className="pick-title">{s.name}</span>
            <span className="pick-desc">{s.description}</span>
            {s.spellcast && <span className="pick-stats">Tratto da incantatore: {IT.traits[s.spellcast]}</span>}
            <FeatureList items={s.foundation} />
          </button>
        ))}
      </div>
    </>
  )
}

function HeritagePicker({ items, value, onPick, label }: { items: typeof ANCESTRIES; value: string; onPick: (id: string) => void; label: string }) {
  const [q, setQ] = useState('')
  const list = items.filter(a => a.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <input className="search" placeholder={`Cerca ${label}`} value={q} onChange={e => setQ(e.target.value)} />
      <div className="list-pick">
        {list.map(a => (
          <button key={a.id} type="button" className={`list-item heritage ${value === a.id ? 'sel' : ''} ${a.image ? 'has-img' : ''}`} onClick={() => onPick(a.id)}>
            {a.image && <img src={a.image} alt="" loading="lazy" />}
            <span className="pick-title">{a.name}{a.custom && <span className="hb-tag">del tavolo</span>}</span>
            <span className="list-feats">{a.features.map(f => f.name).join(', ') || 'Due origini combinate'}</span>
          </button>
        ))}
      </div>
    </>
  )
}

function StepAncestry({ d, set }: StepProps) {
  const a = getAncestry(d.ancestry_id)
  const pure = ANCESTRIES.filter(x => x.id !== 'mixed')
  return (
    <>
      <h2>Origine</h2>
      <HeritagePicker items={ANCESTRIES} value={d.ancestry_id} label="un’origine" onPick={id => set({ ancestry_id: id, mixed: id === 'mixed' ? ['', ''] : undefined })} />
      <ScrollToDetail dep={d.ancestry_id} />
      {a && a.id !== 'mixed' && (
        <div className={`panel detail ${a.card ? 'with-card' : ''}`}>
          {a.card && <img className="heritage-card" src={a.card} alt={`Carta dell’origine ${a.name}`} />}
          <div><h3>{a.name}</h3><p className="lore">{a.description}</p><FeatureList items={a.features} /></div>
        </div>
      )}
      {a?.id === 'mixed' && (
        <div className="panel detail">
          <h3>Origine mista</h3>
          <p className="hint">Prendi il primo privilegio da un’origine e il secondo da un’altra.</p>
          <div className="two-col">
            <label className="field"><span>Primo privilegio da</span>
              <select value={d.mixed?.[0] ?? ''} onChange={e => set({ mixed: [e.target.value, d.mixed?.[1] ?? ''] })}>
                <option value="">Scegli</option>{pure.map(x => <option key={x.id} value={x.id}>{x.name}: {x.features[0]?.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Secondo privilegio da</span>
              <select value={d.mixed?.[1] ?? ''} onChange={e => set({ mixed: [d.mixed?.[0] ?? '', e.target.value] })}>
                <option value="">Scegli</option>{pure.map(x => <option key={x.id} value={x.id}>{x.name}: {x.features[1]?.name}</option>)}
              </select>
            </label>
          </div>
        </div>
      )}
    </>
  )
}

function StepCommunity({ d, set }: StepProps) {
  const c = getCommunity(d.community_id)
  return (
    <>
      <h2>Comunità</h2>
      <HeritagePicker items={COMMUNITIES} value={d.community_id} label="una comunità" onPick={id => set({ community_id: id })} />
      <ScrollToDetail dep={d.community_id} />
      {c && <div className="panel detail"><h3>{c.name}</h3><p className="lore">{c.description}</p><FeatureList items={c.features} /></div>}
    </>
  )
}

function StepTraits({ d, set }: StepProps) {
  const sug = SUGGESTED_TRAITS[d.class_id]
  const used = Object.values(d.traits)
  const remaining = [...TRAIT_ARRAY]
  for (const v of used) { const i = remaining.indexOf(v); if (i >= 0) remaining.splice(i, 1) }
  const spell = getSubclass(d.class_id, d.subclass_id)?.spellcast
  function assign(t: TraitKey, v: number) { set({ traits: { ...d.traits, [t]: v } }) }
  const ok = [...used].sort((a, b) => b - a).join() === TRAIT_ARRAY.join()
  return (
    <>
      <h2>Tratti</h2>
      <p className="hint">Distribuisci +2, +1, +1, +0, +0, −1. {spell && `Il tuo tratto da incantatore è ${IT.traits[spell]}.`}</p>
      {sug && (
        <div className="panel suggest">
          <div>
            <b>Consigliati per {className(d.class_id)}</b>
            <span>{traitsLine(sug.traits)}</span>
            {!sug.fromBook && <small>Proposta dell’app: questa classe non ha una guida nel manuale base.</small>}
            {spell && sug.traits[spell] < 2 && <small>La tua sottoclasse lancia con {IT.traits[spell]}: valuta di scambiare il +2 con quel tratto.</small>}
          </div>
          <button type="button" className="btn btn-hope small" disabled={TRAITS.every(t => d.traits[t] === sug.traits[t])} onClick={() => set({ traits: { ...sug.traits } })}>Usa questi</button>
        </div>
      )}
      <div className="trait-assign">
        {TRAITS.map(t => (
          <div key={t} className={`trait-row ${spell === t ? 'spell' : ''}`}>
            <div><b>{IT.traits[t]}</b><small>{IT.traitVerbs[t]}</small></div>
            <div className="seg tight">
              {[2, 1, 0, -1].map(v => (
                <button key={v} type="button" className={d.traits[t] === v ? 'sel' : ''} onClick={() => assign(t, v)}>{fmt(v)}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className={ok ? 'notice' : 'hint'}>{ok ? 'Distribuzione corretta.' : `Ancora da assegnare: ${remaining.map(fmt).join(', ')}`}</p>
    </>
  )
}

function StepGear({ d, set, level }: StepProps & { level: number }) {
  const spell = getSubclass(d.class_id, d.subclass_id)?.spellcast
  const T = tierOf(level)
  // equipaggiamento fino al rango del livello di partenza, prima il più alto
  const ok = (t: number) => t <= T
  const byTier = <X extends { tier: number }>(a: X, b: X) => b.tier - a.tier
  const prim = WEAPONS.filter(w => ok(w.tier) && w.category === 'primary' && !w.id.includes('wheelchair') && (spell || !w.damage.endsWith('mag'))).sort(byTier)
  const wheel = WEAPONS.filter(w => ok(w.tier) && w.id.includes('wheelchair')).sort(byTier)
  const p = getWeapon(d.primary_weapon_id)
  const sec = WEAPONS.filter(w => ok(w.tier) && w.category === 'secondary').sort(byTier)
  const arm = ARMOR.filter(a => ok(a.tier)).sort(byTier)
  const [maj, sev] = thresholds(d, level)
  return (
    <>
      <h2>Equipaggiamento</h2>
      <p className="field-title">Arma primaria</p>
      <WeaponTable list={[...prim, ...wheel]} value={d.primary_weapon_id} prof={1} showTier={T > 1}
        onPick={id => set({ primary_weapon_id: id, secondary_weapon_id: getWeapon(id)?.burden === 'Two-Handed' ? '' : d.secondary_weapon_id })} />
      <p className="field-title">Arma secondaria {p?.burden === 'Two-Handed' && <small>(non disponibile con un’arma a due mani)</small>}</p>
      {p?.burden !== 'Two-Handed' && (
        <WeaponTable list={sec} value={d.secondary_weapon_id} prof={1} showTier={T > 1} allowNone onPick={id => set({ secondary_weapon_id: id })} />
      )}
      <p className="field-title">Armatura</p>
      <div className="list-pick">
        {arm.map(a => (
          <button key={a.id} type="button" className={`list-item ${d.armor_id === a.id ? 'sel' : ''}`} onClick={() => set({ armor_id: a.id })}>
            <span className="pick-title">{a.name}{T > 1 && <span className="tier-tag">rango {a.tier}</span>}</span>
            <span className="list-feats">Soglie {a.thresholds[0] + level}/{a.thresholds[1] + level}, Armatura {a.score}{a.feature ? `. ${a.feature_it || a.feature}` : ''}</span>
          </button>
        ))}
      </div>
      {d.armor_id && <p className="notice">Con questa scelta: Evasione {evasion(d)}, Armatura {armorScore(d)}, soglie {maj}, {sev} e {sev * 2} (danno massiccio).</p>}
    </>
  )
}

function WeaponTable({ list, value, onPick, allowNone, prof, showTier }: { list: typeof WEAPONS; value: string; onPick: (id: string) => void; allowNone?: boolean; prof: number; showTier?: boolean }) {
  return (
    <div className="list-pick weapons">
      {allowNone && (
        <button type="button" className={`list-item ${!value ? 'sel' : ''}`} onClick={() => onPick('')}><span className="pick-title">Nessuna</span></button>
      )}
      {list.map(w => (
        <button key={w.id} type="button" className={`list-item ${value === w.id ? 'sel' : ''}`} onClick={() => onPick(w.id)}>
          <span className="pick-title">{w.name}{showTier && <span className="tier-tag">rango {w.tier}</span>}</span>
          <span className="w-stats">{IT.traits[w.trait]}, {IT.range[w.range] ?? w.range}, {weaponDamage(w.damage, prof)}, {IT.burden[w.burden]}</span>
          {w.feature && <span className="list-feats">{w.feature_it || w.feature}</span>}
        </button>
      ))}
    </div>
  )
}

function StepExperiences({ d, set }: StepProps) {
  const upd = (i: number, name: string) => set({ experiences: d.experiences.map((e, j) => (j === i ? { ...e, name } : e)) })
  return (
    <>
      <h2>Esperienze</h2>
      <p className="hint">Due Esperienze a +2: un mestiere, un tratto del carattere, un passato. Spendi una Speranza per aggiungerne il bonus a un tiro.</p>
      {d.experiences.map((e, i) => (
        <label key={i} className="field"><span>Esperienza {i + 1} (+2)</span>
          <input value={e.name} maxLength={40} onChange={ev => upd(i, ev.target.value)} placeholder={i === 0 ? 'Cacciatore di taglie' : 'So sempre dove trovare un letto'} />
        </label>
      ))}
    </>
  )
}

const traitsLine = (tr: Record<TraitKey, number>) => TRAITS.map(t => `${IT.traits[t]} ${fmt(tr[t])}`).join(', ')

const ADV_LABEL = (id: string) => ADVANCEMENTS.find(a => a.id === id)?.label ?? id

function StepCards({ d, set }: StepProps) {
  const cls = getClass(d.class_id)!
  const [dom, setDom] = useState(cls.domains[0])
  const cards = useMemo(() => CARDS.filter(c => c.level === 1 && cls.domains.includes(c.domain)), [cls])
  function toggle(id: string) {
    const has = d.loadout.includes(id)
    set({ loadout: has ? d.loadout.filter(x => x !== id) : d.loadout.length < 2 ? [...d.loadout, id] : d.loadout })
  }
  return (
    <>
      <h2>Carte dominio <small>({d.loadout.length}/2)</small></h2>
      <p className="hint">Scegli due carte di livello 1 dai domini della tua classe.</p>
      <div className="seg">
        {cls.domains.map(x => <button key={x} type="button" className={dom === x ? 'sel' : ''} onClick={() => setDom(x)}>{domainName(x)}</button>)}
      </div>
      <div className="card-grid">
        {cards.filter(c => c.domain === dom).map(c => (
          <DomainCardView key={c.id} card={c} selected={d.loadout.includes(c.id)} dim={!d.loadout.includes(c.id) && d.loadout.length >= 2} onClick={() => toggle(c.id)} />
        ))}
      </div>
    </>
  )
}

function StepDetails({ d, set, name, setName, portrait, setPortrait, level }: StepProps & { name: string; setName: (s: string) => void; portrait?: string; setPortrait: (b: Blob | null, url: string) => void; level: Leveled }) {
  const cls = getClass(d.class_id)!
  return (
    <>
      <h2>Chi è il tuo personaggio</h2>
      <div className="two-col">
        <label className="field"><span>Nome</span><input value={name} maxLength={60} onChange={e => setName(e.target.value)} autoFocus /></label>
        <label className="field"><span>Pronomi</span><input value={d.pronouns} onChange={e => set({ pronouns: e.target.value })} placeholder="lei/la" /></label>
      </div>
      <p className="field-title">Ritratto</p>
      <PortraitPicker current={portrait} name={name} accent={d.accent} accent2={d.accent2} onPick={(b, url) => setPortrait(b, url)} onRemove={() => setPortrait(null, '')} />
      <p className="field-title">Colore del personaggio</p>
      <AccentPicker accent={d.accent} accent2={d.accent2} onChange={(accent, accent2) => set({ accent, accent2 })} />
      <label className="field"><span>Aspetto</span>
        <textarea rows={2} value={d.description} onChange={e => set({ description: e.target.value })} placeholder="Abiti, occhi, corporatura, atteggiamento" />
      </label>
      <label className="field"><span>Passato</span>
        <textarea rows={4} value={d.background} onChange={e => set({ background: e.target.value })} placeholder={cls.background_questions.join('\n')} />
      </label>
      <label className="field"><span>Legami</span>
        <textarea rows={3} value={d.connections} onChange={e => set({ connections: e.target.value })} placeholder={cls.connections.join('\n')} />
      </label>
      <Summary d={level.data} name={name} level={level} />
    </>
  )
}

function Summary({ d, name, level }: { d: SheetData; name: string; level: Leveled }) {
  const c = getClass(d.class_id), s = getSubclass(d.class_id, d.subclass_id)
  const anc = d.ancestry_id === 'mixed' ? `${getAncestry(d.mixed?.[0])?.name}/${getAncestry(d.mixed?.[1])?.name}` : getAncestry(d.ancestry_id)?.name
  return (
    <div className="panel summary">
      <h3>{name || 'Senza nome'}</h3>
      <p>Livello {level.level}: PF {level.hp_max}, Stress {level.stress_max}, Evasione {evasion(d)}, Competenza {d.proficiency}.</p>
      <p>{className(c?.id)}, {s?.name}. {anc}, {getCommunity(d.community_id)?.name}.</p>
      <p>{TRAITS.map(t => `${IT.traits[t]} ${fmt(d.traits[t])}`).join(', ')}</p>
      <p>{getWeapon(d.primary_weapon_id)?.name}{d.secondary_weapon_id ? ` e ${getWeapon(d.secondary_weapon_id)?.name}` : ''}, {getArmor(d.armor_id)?.name}</p>
      <p>Esperienze: {d.experiences.map(e => `${e.name} ${fmt(e.bonus)}`).join(', ')}</p>
    </div>
  )
}
