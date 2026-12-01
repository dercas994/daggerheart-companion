import { useEffect, useMemo, useState } from 'react'
import { Sheet, Stepper } from '../ui'
import { EDGES, LANGS, ROLL_TYPES, SKILLS, type RollType, type WsSheet } from '../../lib/wildsea'
import { D6 } from './WsDice'

export interface PoolPreset { edge?: string; skill?: string; type?: RollType; label?: string; adv?: number }
export interface PoolRequest { label: string; dice: number; cut: number; type: string }

const nameOf = (id?: string) => [...EDGES, ...SKILLS, ...LANGS].find(x => x.id === id)?.name ?? ''

/**
 * Composizione della riserva: specializzazione (1d6) + abilità o lingua (gradi) + vantaggio (fino a 2d6),
 * poi la riduzione che toglie i dadi più alti.
 */
export function PoolRoller({ open, onClose, sheet, preset, onRoll, busy }: {
  open: boolean; onClose: () => void; sheet: WsSheet | null; preset?: PoolPreset | null; busy?: boolean
  onRoll: (r: PoolRequest) => void
}) {
  const [type, setType] = useState<RollType>('azione')
  const [edge, setEdge] = useState<string | null>(null)
  const [skill, setSkill] = useState<string | null>(null)
  const [freeEdge, setFreeEdge] = useState(false)
  const [freeRank, setFreeRank] = useState(0)
  const [adv, setAdv] = useState(0)
  const [cut, setCut] = useState(0)
  const [label, setLabel] = useState('')
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (!open) return
    setType(preset?.type ?? 'azione'); setEdge(preset?.edge ?? null); setSkill(preset?.skill ?? null)
    setAdv(preset?.adv ?? 0); setCut(0); setFreeEdge(false); setFreeRank(0)
    setLabel(preset?.label ?? ''); setTouched(!!preset?.label)
  }, [open, preset])

  const rank = sheet ? (skill ? (sheet.skills[skill] ?? sheet.langs[skill] ?? 0) : 0) : freeRank
  const edgeDie = sheet ? (edge ? 1 : 0) : (freeEdge ? 1 : 0)
  const dice = Math.min(8, edgeDie + rank + adv)
  const auto = [nameOf(edge ?? undefined), nameOf(skill ?? undefined)].filter(Boolean).join(' + ')
  const shown = touched ? label : auto

  const known = useMemo(() => {
    if (!sheet) return []
    const s = SKILLS.filter(x => (sheet.skills[x.id] ?? 0) > 0).map(x => ({ ...x, n: sheet.skills[x.id], lang: false }))
    const l = LANGS.filter(x => (sheet.langs[x.id] ?? 0) > 0).map(x => ({ ...x, n: sheet.langs[x.id], lang: true }))
    return [...s, ...l]
  }, [sheet])
  const [showAll, setShowAll] = useState(false)

  return (
    <Sheet open={open} onClose={onClose} title="Tira la riserva">
      <div className="pool-form">
        <fieldset className="pool-sec">
          <legend>Tipo di tiro</legend>
          <div className="chip-grid">
            {ROLL_TYPES.filter(t => t.id !== 'nave').map(t => (
              <button key={t.id} type="button" className={`chip ${type === t.id ? 'sel' : ''}`} aria-pressed={type === t.id} onClick={() => setType(t.id)}>{t.name}</button>
            ))}
          </div>
        </fieldset>

        <fieldset className="pool-sec">
          <legend>Specializzazione <small>1d6</small></legend>
          {sheet ? (
            <div className="chip-grid">
              {EDGES.filter(e => sheet.edges.includes(e.id)).map(e => (
                <button key={e.id} type="button" className={`chip ${edge === e.id ? 'sel' : ''}`} aria-pressed={edge === e.id}
                  onClick={() => setEdge(edge === e.id ? null : e.id)} title={e.hint}>{e.name}</button>
              ))}
              {sheet.edges.length === 0 && <p className="hint">Nessuna specializzazione sulla scheda.</p>}
            </div>
          ) : (
            <label className="toggle"><input type="checkbox" checked={freeEdge} onChange={e => setFreeEdge(e.target.checked)} /> Ha una specializzazione adatta</label>
          )}
        </fieldset>

        <fieldset className="pool-sec">
          <legend>Abilità o lingua <small>un d6 per grado</small></legend>
          {sheet ? (
            <>
              <div className="chip-grid">
                {(showAll ? [...SKILLS.map(x => ({ ...x, n: sheet.skills[x.id] ?? 0, lang: false })), ...LANGS.map(x => ({ ...x, n: sheet.langs[x.id] ?? 0, lang: true }))] : known).map(x => (
                  <button key={x.id} type="button" className={`chip ${skill === x.id ? 'sel' : ''} ${x.lang ? 'lang' : ''}`} aria-pressed={skill === x.id}
                    onClick={() => setSkill(skill === x.id ? null : x.id)} title={x.hint}>
                    {x.name} <span className="chip-n">{x.n}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="btn-link" onClick={() => setShowAll(!showAll)}>{showAll ? 'Solo quelle con gradi' : 'Mostra tutte'}</button>
            </>
          ) : (
            <div className="pool-row"><span>Gradi</span><Stepper value={freeRank} min={0} max={3} onChange={setFreeRank} /></div>
          )}
        </fieldset>

        <fieldset className="pool-sec pool-two">
          <div>
            <legend>Vantaggio</legend>
            <div className="seg" role="radiogroup" aria-label="Vantaggio">
              {[0, 1, 2].map(n => <button key={n} type="button" role="radio" aria-checked={adv === n} className={adv === n ? 'sel' : ''} onClick={() => setAdv(n)}>{n ? `+${n}d6` : 'Nessuno'}</button>)}
            </div>
            <p className="hint">Ambiente, risorse, aspetti, un compagno che aiuta.</p>
          </div>
          <div>
            <legend>Riduzione</legend>
            <Stepper value={cut} min={0} max={6} onChange={setCut} />
            <p className="hint">Difficoltà, precisione o impatto: toglie i dadi più alti dopo il tiro.</p>
          </div>
        </fieldset>

        <label className="field"><span>Cosa stai facendo</span>
          <input value={shown} maxLength={80} placeholder="Saltare sul ramo, colpire il crostaceo…" onChange={e => { setLabel(e.target.value); setTouched(true) }} />
        </label>

        <div className="pool-preview" aria-live="polite">
          <span className="pool-dice" aria-hidden="true">
            {Array.from({ length: dice }, (_, i) => <span key={i} className={i < cut ? 'will-cut' : ''} style={{ ['--i' as string]: i }}><D6 value={6 - (i % 6)} size={30} /></span>)}
          </span>
          <span>{dice ? `${dice}d6${cut ? `, riduzione ${cut}` : ''}` : 'Nessun dado nella riserva'}</span>
        </div>
        {dice > 0 && cut >= dice && <p className="hint">La riduzione toglie tutti i dadi: sarà un disastro.</p>}
        <button className="btn btn-primary btn-block" disabled={!dice || busy}
          onClick={() => onRoll({ label: shown.trim(), dice, cut, type })}>{busy ? 'Tiro…' : `Tira ${dice || ''}d6`}</button>
      </div>
    </Sheet>
  )
}
