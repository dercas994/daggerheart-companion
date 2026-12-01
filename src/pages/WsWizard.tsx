import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { go } from '../lib/router'
import type { Campaign, Character } from '../lib/types'
import { ErrorLine, Spinner, Stepper, useAsync } from '../components/ui'
import { useDraft } from '../lib/draft'
import { TopBar } from '../components/TopBar'
import { AccentPicker, PortraitPicker } from '../components/Portrait'
import {
  ASPECT_KIND, blankSheet, EDGES, LANG_LEVEL, LANGS, newId, ORIGINI, RES_KINDS, RUOLI, SKILLS, STIRPI, sizeTrack,
  type AspectKind, type ResKind, type WsSheet,
} from '../lib/wildsea'
import { Ranks } from '../components/ws/Track'
import { bgByName, useWsContent, type Background } from '../lib/wsContent'
import { AspectCatalog } from '../components/ws/AspectCatalog'

const STEPS = ['Chi sei', 'Specializzazioni', 'Abilità e lingue', 'Aspetti', 'Risorse', 'Motivazioni', 'Ritratto']
const START = {
  novellino: { name: 'Novellino', ranks: 8, maxRank: 2, aspects: 4, res: 4, hint: 'Appena arruolato, ideale per una campagna lunga.' },
  lupo: { name: 'Lupo di Selva', ranks: 15, maxRank: 3, aspects: 6, res: 6, hint: 'Viaggiatore esperto, ideale per le one-shot.' },
}
const HELP: Record<string, string> = {
  'Chi sei': 'La stirpe è ciò che sei, l’origine il luogo che ti ha cresciuto, il ruolo il tuo posto sulla nave.',
  'Specializzazioni': 'Scegline tre: sono il tuo modo di affrontare le cose. Una adatta all’azione aggiunge 1d6 alla riserva.',
  'Abilità e lingue': 'Ogni grado è un d6 nella riserva quando usi quell’abilità o parli quella lingua.',
  'Aspetti': 'Tratti, attrezzature e famigli, presi dalla tua stirpe, origine e ruolo o inventati. Ognuno ha un tracciato e una regola speciale.',
  'Risorse': 'Materiali di recupero, campioni, sussurri e carte nautiche con cui parti.',
  'Motivazioni': 'Le motivazioni ti spingono avanti, i fardelli ti appesantiscono. Tre e tre.',
  'Ritratto': 'Colori e immagine si possono cambiare quando vuoi.',
}

export function WsWizardPage({ campaignId }: { campaignId: string }) {
  const { be } = useApp()
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [d, setD] = useState<WsSheet>(() => ({ ...blankSheet(), start: 'novellino', aspects: [] }))
  const [portrait, setPortrait] = useState<{ blob: Blob; url: string } | null>(null)
  const save = useAsync()
  const content = useWsContent(be)
  const draft = useDraft(be, campaignId, 'wildsea', { step, name, d }, name, s => { setD(x => ({ ...x, ...s.d })); setName(s.name ?? ''); setStep(s.step ?? 0) })
  useEffect(() => { be.getCampaign(campaignId).then(setCampaign).catch(() => {}) }, [be, campaignId])
  useEffect(() => { document.querySelector('.steps li.cur')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }, [step])

  const set = (p: Partial<WsSheet>) => setD(x => ({ ...x, ...p }))
  const bgs = [d.stirpe, d.origine, d.ruolo].map(n => bgByName(content, n)).filter(Boolean) as Background[]
  const from = (has: (b: Background) => boolean) => bgs.filter(has).map(b => b.name)
  const rules = START[d.start ?? 'novellino']
  const spent = [...Object.values(d.skills), ...Object.values(d.langs)].reduce((a, b) => a + b, 0)
  const resCount = Object.values(d.res).reduce((n, l) => n + l.length, 0)
  const valid = [
    !!name.trim(),
    d.edges.length === 3,
    spent === rules.ranks,
    d.aspects.length > 0 && d.aspects.every(a => a.name.trim()),
    true,
    true,
    true,
  ]
  const solo = !!campaign?.solo
  const back = solo ? '#/ws' : `#/c/${campaignId}`

  async function create() {
    const data = { ...d, drives: d.drives.map(x => x.trim()), mires: d.mires.map(m => ({ ...m, text: m.text.trim() })) }
    const c = await save.run(() => be.createCharacter({
      campaign_id: campaignId, name: name.trim(), level: 1, hp_max: 6, hp_marked: 0, stress_max: 6, stress_marked: 0, hope: 2, armor_max: 0, armor_marked: 0,
      data: data as unknown as Character['data'],
    }))
    if (!c) return
    draft.finish()
    if (portrait) {
      try {
        const url = await be.uploadPortrait(campaignId, c.id, portrait.blob)
        await be.updateCharacter(c.id, { data: { ...(c.data as object), portrait_url: url } as Character['data'] })
      } catch { /* il ritratto si può aggiungere dopo */ }
    }
    go(`/pg/${c.id}`)
  }

  if (!campaign || !draft.ready) return <div className="center-screen"><Spinner /></div>
  const label = STEPS[step]

  return (
    <>
      <TopBar game="wildsea" title={solo ? 'Nuova scheda personale' : 'Nuovo personaggio'} back={back} />
      <main className="page wizard ws-wizard">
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
          <p className="wizard-help">{HELP[label]}</p>

          {step === 0 && (
            <>
              <div className="two-col">
                <label className="field"><span>Nome</span><input value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="Sara Tuonabrace" autoFocus /></label>
                <label className="field"><span>Pronomi</span><input value={d.pronouns ?? ''} onChange={e => set({ pronouns: e.target.value })} placeholder="lei/sua" /></label>
              </div>
              <p className="field-title">Da dove parti</p>
              <div className="ws-start">
                {(Object.keys(START) as (keyof typeof START)[]).map(k => (
                  <button key={k} type="button" className={`ws-start-card ${d.start === k ? 'sel' : ''}`} aria-pressed={d.start === k}
                    onClick={() => set({ start: k, skills: {}, langs: {} })}>
                    <b>{START[k].name}</b>
                    <small>{START[k].hint}</small>
                    <span>{START[k].ranks} gradi (massimo {START[k].maxRank}), {START[k].aspects} aspetti, {START[k].res} risorse</span>
                  </button>
                ))}
              </div>
              <PickRow title="Stirpe" options={STIRPI} value={d.stirpe} onChange={v => set({ stirpe: v })} bg={bgByName(content, d.stirpe)} />
              <PickRow title="Origine" options={ORIGINI} value={d.origine} onChange={v => set({ origine: v })} bg={bgByName(content, d.origine)} />
              <PickRow title="Ruolo" options={RUOLI} value={d.ruolo} onChange={v => set({ ruolo: v })} bg={bgByName(content, d.ruolo)} />
              {bgs.length > 0 && <p className="hint">Nei prossimi passaggi trovi evidenziato quello che il manuale suggerisce per {bgs.map(b => b.name).join(', ')} (creazione rapida: una specializzazione, cinque gradi, due aspetti e due risorse da ognuno).</p>}
            </>
          )}

          {step === 1 && (
            <>
              <p className="ws-counter"><b>{d.edges.length}</b> di 3</p>
              <div className="ws-edges">
                {EDGES.map(e => {
                  const on = d.edges.includes(e.id)
                  return (
                    <button key={e.id} type="button" className={`ws-edge ${on ? 'on' : ''}`} aria-pressed={on} disabled={!on && d.edges.length >= 3}
                      onClick={() => set({ edges: on ? d.edges.filter(x => x !== e.id) : [...d.edges, e.id] })}>
                      <b>{e.name}</b><small>{e.hint}</small>
                      <SuggestTag names={from(b => b.quick.edges.includes(e.id))} />
                    </button>
                  )
                })}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <p className="ws-counter" aria-live="polite"><b>{rules.ranks - spent}</b> gradi da assegnare, massimo {rules.maxRank} per voce</p>
              <h2>Abilità</h2>
              <ul className="ws-skills">
                {SKILLS.map(x => {
                  const n = d.skills[x.id] ?? 0
                  return (
                    <li key={x.id} className={n ? 'has' : ''}>
                      <span className="ws-skill"><b>{x.name}</b><small>{x.hint}</small><SuggestTag names={from(b => b.quick.skills.includes(x.id))} /></span>
                      <Ranks label={x.name} value={n} max={rules.maxRank} onChange={v => { if (spent - n + v <= rules.ranks) set({ skills: { ...d.skills, [x.id]: v } }) }} />
                    </li>
                  )
                })}
              </ul>
              <h2>Lingue</h2>
              <ul className="ws-skills langs">
                {LANGS.map(x => {
                  const n = d.langs[x.id] ?? 0
                  return (
                    <li key={x.id} className={n ? 'has' : ''}>
                      <span className="ws-skill"><b>{x.name}</b><small>{n ? LANG_LEVEL[n] : x.hint}</small><SuggestTag names={from(b => b.quick.langs.includes(x.id))} /></span>
                      <Ranks label={x.name} value={n} max={rules.maxRank} onChange={v => { if (spent - n + v <= rules.ranks) set({ langs: { ...d.langs, [x.id]: v } }) }} />
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          {step === 3 && (
            <>
              <p className="ws-counter"><b>{d.aspects.length}</b> di {rules.aspects}</p>
              <div className="ws-cards">
                {d.aspects.map(a => (
                  <article key={a.id} className={`ws-card k-${a.kind}`}>
                    <div className="ws-card-edit">
                      <label className="field"><span>Nome</span><input value={a.name} maxLength={60} placeholder="Occhi di Linfa"
                        onChange={e => set({ aspects: d.aspects.map(x => (x.id === a.id ? { ...x, name: e.target.value } : x)) })} /></label>
                      <div className="ws-card-row">
                        <label className="field"><span>Tipo</span>
                          <select value={a.kind} onChange={e => set({ aspects: d.aspects.map(x => (x.id === a.id ? { ...x, kind: e.target.value as AspectKind } : x)) })}>
                            {(Object.keys(ASPECT_KIND) as AspectKind[]).map(k => <option key={k} value={k}>{ASPECT_KIND[k]}</option>)}
                          </select>
                        </label>
                        <div className="field"><span>Caselle</span><Stepper value={a.track.length} min={1} max={6}
                          onChange={n => set({ aspects: d.aspects.map(x => (x.id === a.id ? { ...x, track: sizeTrack(x.track, n) } : x)) })} /></div>
                      </div>
                      <label className="field"><span>Regola speciale e dettagli</span><textarea rows={3} value={a.details}
                        onChange={e => set({ aspects: d.aspects.map(x => (x.id === a.id ? { ...x, details: e.target.value } : x)) })} /></label>
                      <button className="btn-link danger" onClick={() => set({ aspects: d.aspects.filter(x => x.id !== a.id) })}>Togli</button>
                    </div>
                  </article>
                ))}
              </div>
              {d.aspects.length < 7 && <button className="btn btn-ghost" onClick={() => set({ aspects: [...d.aspects, { id: newId(), name: '', kind: 'tratto', track: [0, 0, 0], details: '' }] })}>Scrivi un aspetto tuo</button>}
              {content && content.bg.length > 0 && (
                <AspectCatalog content={content} prefer={bgs} taken={d.aspects.map(a => a.name)} full={d.aspects.length >= 7}
                  onPick={a => set({ aspects: [...d.aspects, { id: newId(), name: a.name, kind: a.kind, track: Array(a.size).fill(0), details: a.text }] })} />
              )}
            </>
          )}

          {step === 4 && (
            <>
              <p className="ws-counter"><b>{resCount}</b> di {rules.res}</p>
              <div className="ws-res-grid">
                {RES_KINDS.map(k => <WizardRes key={k.id} kind={k.id} d={d} set={set} suggest={[...new Set(bgs.flatMap(b => b.quick.res[k.id] ?? []))]} />)}
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <h2>Motivazioni</h2>
              {d.drives.map((x, i) => (
                <label key={i} className="field"><span>Motivazione {i + 1}</span>
                  <input value={x} maxLength={120} placeholder={['Ritrovare la nave di mia madre', 'Assaggiare la carne di un leviatano', 'Ripagare il debito con i Gau'][i]}
                    onChange={e => set({ drives: d.drives.map((y, j) => (j === i ? e.target.value : y)) })} /></label>
              ))}
              <Suggestions items={[...new Set(bgs.flatMap(b => b.quick.drives))]} used={d.drives}
                onPick={x => { const i = d.drives.findIndex(y => !y.trim()); if (i >= 0) set({ drives: d.drives.map((y, j) => (j === i ? x : y)) }) }} />
              <h2>Fardelli</h2>
              {d.mires.map((m, i) => (
                <label key={i} className="field"><span>Fardello {i + 1}</span>
                  <input value={m.text} maxLength={120} placeholder={['Il dito con cui spari trema', 'Il metallo intorno a te crepita', 'Il cielo lontano ti chiama'][i]}
                    onChange={e => set({ mires: d.mires.map((y, j) => (j === i ? { ...y, text: e.target.value } : y)) })} /></label>
              ))}
            </>
          )}

          {step === 5 && (
            <Suggestions items={[...new Set(bgs.flatMap(b => b.quick.mires))]} used={d.mires.map(m => m.text)}
              onPick={x => { const i = d.mires.findIndex(y => !y.text.trim()); if (i >= 0) set({ mires: d.mires.map((y, j) => (j === i ? { ...y, text: x } : y)) }) }} />
          )}

          {step === 6 && (
            <>
              <p className="field-title">Ritratto</p>
              <PortraitPicker current={portrait?.url} name={name} accent={d.accent} accent2={d.accent2}
                onPick={(blob, url) => setPortrait({ blob, url })} onRemove={() => setPortrait(null)} />
              <p className="field-title">Colori del personaggio</p>
              <AccentPicker accent={d.accent ?? ''} accent2={d.accent2} onChange={(accent, accent2) => set({ accent, accent2 })} />
            </>
          )}
        </div>

        <ErrorLine error={save.error} />
        <div className="wizard-nav">
          <button className="btn btn-ghost" disabled={step === 0} onClick={() => setStep(s => s - 1)}>Indietro</button>
          {step < STEPS.length - 1
            ? <button className="btn btn-primary" disabled={!valid[step]} onClick={() => setStep(s => s + 1)}>Avanti: {STEPS[step + 1]}</button>
            : <button className="btn btn-primary" disabled={!valid.every(Boolean) || save.busy} onClick={create}>Crea il personaggio</button>}
        </div>
      </main>
    </>
  )
}

function SuggestTag({ names }: { names: string[] }) {
  if (!names.length) return null
  return <span className="ws-sugg-tag">da {names.join(', ')}</span>
}

function Suggestions({ items, used, onPick }: { items: string[]; used: string[]; onPick: (x: string) => void }) {
  const left = items.filter(x => !used.includes(x))
  if (!left.length) return null
  return (
    <div className="ws-suggest">
      <span className="hint">Dal manuale, tocca per usarla:</span>
      {left.map(x => <button key={x} type="button" className="chip" onClick={() => onPick(x)}>{x}</button>)}
    </div>
  )
}

function PickRow({ title, options, value, onChange, bg }: { title: string; options: string[]; value?: string; onChange: (v: string) => void; bg?: Background }) {
  const custom = !!value && !options.includes(value)
  return (
    <div className="ws-pick">
      <p className="field-title">{title}</p>
      <div className="chip-grid">
        {options.map(o => <button key={o} type="button" className={`chip ${value === o ? 'sel' : ''}`} aria-pressed={value === o} onClick={() => onChange(value === o ? '' : o)}>{o}</button>)}
      </div>
      {bg && <p className="ws-tagline"><b>{bg.name}</b>: {bg.tagline}</p>}
      <input className="ws-pick-free" value={custom ? value : ''} onChange={e => onChange(e.target.value)} placeholder="Oppure scrivine uno tuo" aria-label={`${title} personalizzata`} />
    </div>
  )
}

function WizardRes({ kind, d, set, suggest }: { kind: ResKind; d: WsSheet; set: (p: Partial<WsSheet>) => void; suggest: string[] }) {
  const meta = RES_KINDS.find(k => k.id === kind)!
  const [v, setV] = useState('')
  const list = d.res[kind]
  return (
    <div className={`ws-res r-${kind}`}>
      <h3>{meta.name}</h3>
      <ul>{list.map(r => <li key={r.id}><span>{r.name}</span><button className="ws-x" aria-label={`Togli ${r.name}`} onClick={() => set({ res: { ...d.res, [kind]: list.filter(x => x.id !== r.id) } })}>×</button></li>)}</ul>
      {suggest.filter(x => !list.some(r => r.name === x)).length > 0 && (
        <div className="ws-suggest">
          {suggest.filter(x => !list.some(r => r.name === x)).map(x => (
            <button key={x} type="button" className="chip" onClick={() => set({ res: { ...d.res, [kind]: [...list, { id: newId(), name: x }] } })}>+ {x}</button>
          ))}
        </div>
      )}
      <form className="ws-res-add" onSubmit={e => { e.preventDefault(); if (!v.trim()) return; set({ res: { ...d.res, [kind]: [...list, { id: newId(), name: v.trim() }] } }); setV('') }}>
        <input value={v} onChange={e => setV(e.target.value)} placeholder={`Nuovo ${meta.one.toLowerCase()}`} maxLength={60} aria-label={meta.one} />
        <button className="btn btn-ghost small" disabled={!v.trim()}>Aggiungi</button>
      </form>
    </div>
  )
}
