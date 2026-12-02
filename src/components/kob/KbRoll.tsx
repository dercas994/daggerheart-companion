import { useEffect, useMemo, useState } from 'react'
import { Sheet, Stepper } from '../ui'
import type { KobRollReq, Roll } from '../../lib/types'
import {
  DICE, SPELL, STATS, gradeBonus, hasTrait, kobOf, magicTraitBonus, outcomeText, spellDifficulty, statName, wandBonus,
  type Die, type KbSheet, type SpellPick, type Stat,
} from '../../lib/kob'
import type { KbContent } from '../../lib/kobContent'

/** Forma del dado, disegnata: un poligono diverso per ogni dado. */
export function DieShape({ sides, size = 34, label = true }: { sides: Die; size?: number; label?: boolean }) {
  const pts: Record<Die, string> = {
    4: '50,8 94,86 6,86',
    6: '12,12 88,12 88,88 12,88',
    8: '50,4 94,50 50,96 6,50',
    10: '50,4 92,40 76,92 24,92 8,40',
    12: '50,4 90,30 82,82 18,82 10,30',
    20: '50,3 92,27 92,73 50,97 8,73 8,27',
  }
  return (
    <svg className={`kb-die s${sides}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <polygon points={pts[sides]} />
      {label && <text x="50" y={sides === 4 ? 66 : 56} dominantBaseline="middle" textAnchor="middle">{sides}</text>}
    </svg>
  )
}

/**
 * Prova: caratteristica (o dado del PNG), magia con calcolo della difficoltà,
 * Azione Pensata o Decisione Avventata, Segnalini Avversità e aiuto degli amici.
 */
export function KbRollSheet({ open, onClose, sheet, preset, magicPreset, onRoll, busy, content }: {
  open: boolean; onClose: () => void; sheet: KbSheet | null; preset?: Stat | null; magicPreset?: boolean
  onRoll: (req: KobRollReq) => void; busy?: boolean; content: KbContent | null
}) {
  const [stat, setStat] = useState<Stat | null>(preset ?? null)
  const [npcDie, setNpcDie] = useState<Die>(10)
  const [magic, setMagic] = useState(!!magicPreset)
  const [spell, setSpell] = useState<SpellPick>({ intensita: 1, raggio: 1, durata: 0, esperienza: 1 })
  const [target, setTarget] = useState<number | null>(8)
  const [pensata, setPensata] = useState(false)
  const [half, setHalf] = useState(false)
  const [tokens, setTokens] = useState(0)
  const [help, setHelp] = useState(0)
  const [extra, setExtra] = useState(0)
  const [broom, setBroom] = useState(false)
  const [defending, setDefending] = useState(false)
  const [label, setLabel] = useState('')
  useEffect(() => {
    if (!open) return
    setStat(preset ?? null); setMagic(!!magicPreset); if (!sheet) setTarget(null); setTokens(0); setHelp(0); setExtra(0); setHalf(false); setLabel(''); setDefending(false)
  }, [open, preset, magicPreset])

  const fear = sheet?.pauraOra ?? 0
  const broomData = content?.brooms.find(b => b.name === sheet?.scopa?.marca)
  const pratico = sheet ? hasTrait(sheet, 'Pratico') : false
  const sides: Die = sheet ? (stat ? sheet.dice[stat] ?? 6 : 6) : npcDie
  const leader = broom && broomData?.name.startsWith('Cruiser') && !fear
  // in magia e con la paura in scena si tira sempre di fretta (Decisione Avventata)
  const canThink = !magic && (!fear || leader)
  const mode: 'pensata' | 'avventata' = canThink && pensata ? 'pensata' : 'avventata'

  const bonuses = useMemo(() => {
    const out: { label: string; v: number }[] = []
    if (!sheet || !stat) return out
    const g = gradeBonus(sheet, stat); if (g) out.push({ label: 'grado', v: g })
    if (magic) {
      const w = wandBonus(sheet, stat); if (w) out.push({ label: pratico ? 'bacchetta (Pratico)' : 'bacchetta', v: w })
      const t = magicTraitBonus(sheet, stat); if (t) out.push({ label: t === 5 ? 'Maestro' : t === 3 ? 'Competente' : 'Preparato', v: t })
    }
    if (broom && broomData?.stat === stat) out.push({ label: 'scopa', v: 1 })
    return out
  }, [sheet, stat, magic, broom, broomData, pratico])
  const bonus = bonuses.reduce((a, b) => a + b.v, 0) + extra
  const diff = magic ? spellDifficulty(spell) : target
  const tokenValue = (broom && broomData?.name.startsWith('Daring')) || (defending && sheet && hasTrait(sheet, 'Resiliente')) ? 2 : 1
  const have = sheet?.tokens ?? 0
  const maxTok = Math.min(have, 30)
  const ready = sheet ? !!stat : true
  const gain = sheet && hasTrait(sheet, 'Rilassato') ? 2 : 1
  const pieces = [`d${sides}`, magic ? 'd4' : '', bonus ? `${bonus > 0 ? '+' : '−'}${Math.abs(bonus)}` : '', tokens ? `+${tokens * tokenValue} segnalini` : '', help ? `+${help} aiuto` : '', fear ? `−${fear} paura` : ''].filter(Boolean)

  function roll() {
    if (!ready) return
    onRoll({
      label: label.trim() || (sheet && stat ? `${magic ? 'Magia di ' : ''}${statName(stat)}` : magic ? 'Magia di un PNG' : 'Tiro per un PNG'),
      sides, target: diff, half: mode === 'pensata' && half, magic, bonus, tokens, tokenValue, help: mode === 'pensata' ? help : 0, penalty: fear,
      stat: stat ?? '', mode, gain,
    })
  }

  return (
    <Sheet open={open} onClose={onClose} title={sheet ? 'Prova' : 'Tiro per un PNG'}>
      <div className="kb-roll">
        {sheet ? (
          <div className="kb-stat-pick" role="radiogroup" aria-label="Caratteristica">
            {STATS.map(s => (
              <button key={s.id} type="button" role="radio" aria-checked={stat === s.id} className={stat === s.id ? 'sel' : ''} onClick={() => setStat(s.id)}>
                <DieShape sides={sheet.dice[s.id] ?? 6} size={30} />
                <span>{s.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="kb-stat-pick dice" role="radiogroup" aria-label="Dado">
            {DICE.map(d => (
              <button key={d} type="button" role="radio" aria-checked={npcDie === d} className={npcDie === d ? 'sel' : ''} onClick={() => setNpcDie(d)}>
                <DieShape sides={d} size={30} /><span>d{d}</span>
              </button>
            ))}
          </div>
        )}
        {stat && <p className="hint kb-stat-hint">{magic ? `Magia di ${statName(stat)}: ${STATS.find(s => s.id === stat)!.magic}.` : `${statName(stat)}: ${STATS.find(s => s.id === stat)!.what}.`}</p>}

        <div className="seg" role="radiogroup" aria-label="Tipo di prova">
          <button type="button" role="radio" aria-checked={!magic} className={!magic ? 'sel' : ''} onClick={() => setMagic(false)}>Prova</button>
          <button type="button" role="radio" aria-checked={magic} className={magic ? 'sel' : ''} onClick={() => setMagic(true)}>Magia <small>+d4</small></button>
        </div>

        {magic ? (
          <fieldset className="kb-spell">
            <legend>Difficoltà dell’incantesimo <b>{diff}</b></legend>
            {(['intensita', 'raggio', 'durata', 'esperienza'] as const).map(k => (
              <div key={k} className="kb-spell-row">
                <span className="kb-spell-k">{{ intensita: 'Effetto', raggio: 'Raggio', durata: 'Durata', esperienza: 'Esperienza' }[k]}</span>
                <div className="kb-chips">
                  {SPELL[k].map((o, i) => (
                    <button key={o.name} type="button" className={`chip ${spell[k] === i ? 'sel' : ''}`} aria-pressed={spell[k] === i} title={o.hint} onClick={() => setSpell(p => ({ ...p, [k]: i }))}>
                      {o.name} <small>+{o.v}</small>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <p className="hint">La difficoltà la dice il master prima del tiro: in caso di dubbio si segue lui.</p>
          </fieldset>
        ) : (
          <div className="kb-target">
            <span>Difficoltà</span>
            {target == null
              ? <button type="button" className="btn-link" onClick={() => setTarget(8)}>Imposta</button>
              : <Stepper value={target} min={1} max={40} onChange={setTarget} />}
            {!sheet && target != null && <button type="button" className="btn-link" onClick={() => setTarget(null)}>Tiro contrapposto, senza difficoltà</button>}
          </div>
        )}

        {sheet && (
          <>
            {!magic && (
              <div className="seg" role="radiogroup" aria-label="Come agisci">
                <button type="button" role="radio" aria-checked={mode === 'pensata'} disabled={!canThink} className={mode === 'pensata' ? 'sel' : ''} onClick={() => setPensata(true)}>Azione Pensata</button>
                <button type="button" role="radio" aria-checked={mode === 'avventata'} className={mode === 'avventata' ? 'sel' : ''} onClick={() => setPensata(false)}>Decisione Avventata</button>
              </div>
            )}
            <p className="hint">
              {magic ? 'La magia si lancia sempre di getto, come una Decisione Avventata.'
                : fear && !leader ? `Hai davanti la tua paura: solo Decisioni Avventate e −${fear} al tiro.`
                : mode === 'pensata' ? 'Hai tempo: puoi prendere metà del dado senza tirare, e gli amici possono aiutarti con i loro segnalini.'
                : 'Di fretta, sotto pressione: si tira e basta, gli amici non possono aiutarti.'}
            </p>
            {mode === 'pensata' && (
              <label className="toggle"><input type="checkbox" checked={half} onChange={e => setHalf(e.target.checked)} /> Non tirare: prendi {sides / 2} (metà del d{sides})</label>
            )}
            <div className="kb-tok-row">
              <span>Segnalini Avversità <small>ne hai {have}{tokenValue === 2 ? ', valgono +2' : ''}</small></span>
              <Stepper value={tokens} min={0} max={maxTok} onChange={setTokens} />
            </div>
            {mode === 'pensata' && (
              <div className="kb-tok-row">
                <span>Aiuto degli amici <small>i loro segnalini (li tolgono dalla loro scheda)</small></span>
                <Stepper value={help} min={0} max={20} onChange={setHelp} />
              </div>
            )}
            {broomData && (
              <label className="toggle"><input type="checkbox" checked={broom} onChange={e => setBroom(e.target.checked)} /> In sella alla {broomData.name} <small className="hint">{broomData.text}</small></label>
            )}
            {hasTrait(sheet, 'Resiliente') && magic === false && (
              <label className="toggle"><input type="checkbox" checked={defending} onChange={e => setDefending(e.target.checked)} /> Ti difendi da un incantesimo (Resiliente: segnalini a +2)</label>
            )}
          </>
        )}

        <div className="kb-tok-row">
          <span>Altri bonus <small>{bonuses.length ? bonuses.map(b => `${b.label} +${b.v}`).join(', ') : 'es. Esperto di… +3'}</small></span>
          <Stepper value={extra} min={-10} max={10} onChange={setExtra} />
        </div>
        <label className="field"><span>Cosa fai (facoltativo)</span><input value={label} maxLength={80} onChange={e => setLabel(e.target.value)} placeholder={magic ? 'Faccio levitare il calderone' : 'Scavalco il muro del giardino'} /></label>

        <div className="kb-roll-go">
          <p className="kb-formula">{mode === 'pensata' && half ? `${sides / 2}` : pieces[0]}{pieces.slice(1).map(p => ` ${p.startsWith('−') || p.startsWith('+') ? p : '+ ' + p}`).join('')}{diff != null ? <> contro <b>{diff}</b></> : null}</p>
          <button className="btn btn-primary" disabled={!ready || busy} onClick={roll}>{mode === 'pensata' && half ? 'Prendi il risultato' : 'Tira'}</button>
        </div>
      </div>
    </Sheet>
  )
}

/** Riga leggibile di un tiro: dadi, bonus, esito e chi racconta. */
export function KbRollLine({ r, onUndo }: { r: Roll; onUndo?: (r: Roll) => void }) {
  const k = kobOf(r)
  if (!k) return null
  const parts: string[] = []
  parts.push(k.half ? `metà del d${k.sides}: ${k.rolls[0]}` : `d${k.sides}: ${k.rolls.join(' + ')}${k.lucky ? ' (Colpo di Fortuna!)' : ''}`)
  if (k.magic != null) parts.push(`magia ${k.magic}`)
  if (k.bonus) parts.push(`bonus ${k.bonus > 0 ? '+' : ''}${k.bonus}`)
  if (k.tokens) parts.push(`${k.tokens} segnalin${k.tokens === 1 ? 'o' : 'i'}${k.token_value === 2 ? ' ×2' : ''}`)
  if (k.help) parts.push(`aiuto +${k.help}`)
  if (k.penalty) parts.push(`paura −${k.penalty}`)
  const time = new Date(r.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
  return (
    <article className={`kb-roll-line ${k.success == null ? 'open' : k.success ? 'ok' : 'ko'} ${k.lucky ? 'lucky' : ''}`}>
      <span className="kb-roll-total"><DieShape sides={k.sides} size={42} label={false} /><b>{r.total}</b></span>
      <div className="kb-roll-body">
        <p><b>{r.roller_name}</b> {r.label}</p>
        <small>{parts.join(', ')}{k.target != null ? ` · difficoltà ${k.target}` : ''}{k.mode === 'pensata' ? ' · Azione Pensata' : ''}</small>
        {k.margin != null && <p className="kb-roll-out">{k.success ? 'Riuscita' : `Fallita${k.gain && r.character_id ? `, +${k.gain} segnalin${k.gain === 1 ? 'o' : 'i'}` : ''}`}: {outcomeText(k.margin, k.magic != null)}</p>}
      </div>
      <span className="kb-roll-side"><time>{time}</time>{onUndo && <button className="btn btn-ghost small" onClick={() => onUndo(r)}>Elimina</button>}</span>
    </article>
  )
}

export function KbRollLog({ rolls, onUndo, limit = 30 }: { rolls: Roll[]; onUndo?: (r: Roll) => void; limit?: number }) {
  const list = rolls.filter(r => r.kind === 'kob').slice(0, limit)
  if (!list.length) return <p className="empty">Nessun tiro ancora. Le prove di tutti compaiono qui in tempo reale.</p>
  return <div className="kb-roll-log">{list.map(r => <KbRollLine key={r.id} r={r} onUndo={onUndo} />)}</div>
}
