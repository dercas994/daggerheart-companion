import { useEffect, useMemo, useState } from 'react'
import type { Roll } from '../../lib/types'
import { poolOf, RESULT_MEANING, RESULT_TITLE, ROLL_TYPES, type RollType } from '../../lib/wildsea'

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[30, 26], [70, 26], [30, 50], [70, 50], [30, 74], [70, 74]],
}

/** d6 intagliato nel legno, con i punti a seme. */
export function D6({ value, tone = '', size = 54 }: { value: number; tone?: string; size?: number }) {
  return (
    <svg className={`ws-d6 ${tone}`} viewBox="0 0 100 100" width={size} height={size} aria-label={value ? String(value) : undefined}>
      <rect x="6" y="6" width="88" height="88" rx="20" className="ws-d6-body" />
      {(PIPS[value] ?? []).map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="8" ry="9.5" className="ws-d6-pip" />)}
    </svg>
  )
}

const typeName = (t: string) => ROLL_TYPES.find(x => x.id === t)?.name ?? 'Azione'

/** Ordine di lettura: tenuti dal più alto, poi i dadi tolti dalla riduzione. */
function arrange(pool: number[], cut: number) {
  const sorted = pool.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v)
  const cutSet = new Set(sorted.slice(0, cut).map(x => x.i))
  const kept = sorted.filter(x => !cutSet.has(x.i))
  const top = kept[0]?.v ?? 0
  const counts: Record<number, number> = {}
  kept.forEach(x => { counts[x.v] = (counts[x.v] ?? 0) + 1 })
  return pool.map((v, i) => ({ v, cut: cutSet.has(i), top: !cutSet.has(i) && v === top, twin: !cutSet.has(i) && counts[v] > 1 }))
}

export function WsDiceOverlay({ roll, onClose }: { roll: Roll; onClose: () => void }) {
  const p = poolOf(roll)!
  const fast = reduced()
  const dice = useMemo(() => arrange(p.pool, p.cut), [roll.id])
  const [phase, setPhase] = useState<'tumble' | 'cut' | 'reveal'>(fast ? 'reveal' : 'tumble')
  const [faces, setFaces] = useState(() => p.pool.slice())
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') onClose() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
  useEffect(() => {
    if (fast) return
    const flick = setInterval(() => setFaces(p.pool.map(() => 1 + Math.floor(Math.random() * 6))), 75)
    const stop = setTimeout(() => { clearInterval(flick); setFaces(p.pool.slice()) }, 950)
    const cut = setTimeout(() => setPhase(p.cut ? 'cut' : 'reveal'), 1050)
    const rev = setTimeout(() => setPhase('reveal'), p.cut ? 1700 : 1100)
    navigator.vibrate?.(30)
    return () => { clearInterval(flick); clearTimeout(stop); clearTimeout(cut); clearTimeout(rev) }
  }, [roll.id])
  const type = (p.type in RESULT_MEANING ? p.type : 'azione') as RollType
  const settled = phase !== 'tumble'
  return (
    <div className={`dice-overlay ws-overlay res-${p.result} ${phase}`} onClick={onClose} role="dialog" aria-label={`${RESULT_TITLE[p.result]}${p.twist ? ' con svolta' : ''}`}>
      <div className="ws-ov-inner">
        <p className="ws-ov-who">{roll.roller_name}{roll.label ? ` · ${roll.label}` : ''}</p>
        <div className="ws-ov-dice">
          {dice.map((d, i) => (
            <span key={i} className={`ws-ov-die ${settled && d.cut ? 'cut' : ''} ${phase === 'reveal' && d.top ? 'top' : ''} ${phase === 'reveal' && d.twin ? 'twin' : ''}`}
              style={{ ['--i' as string]: i }}>
              <D6 value={phase === 'tumble' ? faces[i] : d.v} size={58} />
            </span>
          ))}
        </div>
        {phase === 'reveal' && (
          <div className="ws-ov-result">
            <h2>{RESULT_TITLE[p.result]}</h2>
            {p.twist && <p className="ws-ov-twist">Svolta!</p>}
            <p className="ws-ov-kind">Tiro {typeName(p.type).toLowerCase()}{p.cut ? `, riduzione ${p.cut}` : ''}</p>
            <p className="ws-ov-mean">{RESULT_MEANING[type][p.result]}</p>
            {p.twist && <p className="ws-ov-mean">{RESULT_MEANING[type].svolta}</p>}
            <p className="hint">Tocca per chiudere</p>
          </div>
        )}
      </div>
    </div>
  )
}

export function WsRollLog({ rolls, limit = 12, onUndo }: { rolls: Roll[]; limit?: number; onUndo?: (r: Roll) => void }) {
  const list = rolls.filter(r => r.kind === 'pool').slice(0, limit)
  if (!list.length) return <p className="empty">Nessun tiro ancora. I tiri della ciurma compaiono qui in tempo reale.</p>
  return (
    <ol className="ws-log">
      {list.map(r => {
        const p = poolOf(r)!
        const d = arrange(p.pool, p.cut)
        return (
          <li key={r.id} className={`res-${p.result}`}>
            <span className="wl-res">{RESULT_TITLE[p.result]}{p.twist && <small>svolta</small>}</span>
            <span className="wl-main">
              <b>{r.roller_name}</b>{r.label ? ` ${r.label}` : ''}
              <span className="wl-dice" aria-label={`Dadi: ${p.pool.join(', ')}${p.cut ? `, riduzione ${p.cut}` : ''}`}>
                {d.map((x, i) => <i key={i} className={`${x.cut ? 'cut' : ''} ${x.top ? 'top' : ''}`}>{x.v}</i>)}
              </span>
            </span>
            <time>{new Date(r.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</time>
            {onUndo && <button className="rl-undo" onClick={() => onUndo(r)} aria-label={`Elimina il tiro di ${r.roller_name}`}>Elimina</button>}
          </li>
        )
      })}
    </ol>
  )
}
