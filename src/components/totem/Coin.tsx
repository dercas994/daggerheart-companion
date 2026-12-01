import { useEffect, useState } from 'react'
import type { Roll } from '../../lib/types'
import { coinOf } from '../../lib/totem'
import { Sheet } from '../ui'

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Le due facce della Moneta del Destino: la luna (testa) e la falena (croce). */
export function CoinFace({ side }: { side: 'testa' | 'croce' }) {
  return side === 'testa' ? (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="40" className="cf-ring" />
      <path d="M58 26 A26 26 0 1 0 58 74 A20 20 0 1 1 58 26Z" className="cf-ink" />
      <circle cx="68" cy="36" r="2.2" className="cf-ink" /><circle cx="74" cy="52" r="1.6" className="cf-ink" /><circle cx="66" cy="66" r="2" className="cf-ink" />
    </svg>
  ) : (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="40" className="cf-ring" />
      <path d="M50 34 C40 22 22 24 24 40 C25 50 36 52 47 50 C38 56 30 66 36 74 C42 80 48 70 50 58 C52 70 58 80 64 74 C70 66 62 56 53 50 C64 52 75 50 76 40 C78 24 60 22 50 34Z" className="cf-ink" />
      <path d="M50 30 L50 70" className="cf-line" />
      <path d="M48 31 C46 25 42 22 39 21 M52 31 C54 25 58 22 61 21" className="cf-line" />
    </svg>
  )
}

export function Coin({ side, spinning, fatal }: { side: 'testa' | 'croce'; spinning?: boolean; fatal?: 'testa' | 'croce' }) {
  return (
    <div className={`tt-coin ${spinning ? 'spin' : ''} show-${side}`}>
      <div className={`tt-face front ${fatal === 'testa' ? 'fatal' : ''}`}><CoinFace side="testa" /></div>
      <div className={`tt-face back ${fatal === 'croce' ? 'fatal' : ''}`}><CoinFace side="croce" /></div>
    </div>
  )
}

/** Lancio della Moneta: gira in aria, ricade, poi l'esito. */
export function CoinOverlay({ roll, onClose }: { roll: Roll; onClose: () => void }) {
  const c = coinOf(roll)!
  const [phase, setPhase] = useState<'air' | 'land'>(reduced() ? 'land' : 'air')
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') onClose() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
  useEffect(() => {
    if (phase === 'land') return
    navigator.vibrate?.(25)
    const t = setTimeout(() => { setPhase('land'); navigator.vibrate?.(c.success ? 20 : [40, 60, 40]) }, 1700)
    return () => clearTimeout(t)
  }, [roll.id])
  return (
    <div className={`dice-overlay tt-overlay ${phase} ${c.success ? 'ok' : 'ko'}`} onClick={onClose} role="dialog" aria-label={c.success ? 'Prova superata' : 'Prova fallita'}>
      <div className="tt-ov-inner">
        <p className="tt-ov-who">{roll.roller_name}{roll.label ? ` · ${roll.label}` : ''}</p>
        <div className="tt-toss"><Coin side={c.side} spinning={phase === 'air'} fatal={phase === 'land' ? c.fatal : undefined} /></div>
        {phase === 'land' && (
          <div className="tt-ov-result">
            <h2>{c.success ? 'Superata' : 'Fallita'}</h2>
            <p>È uscita {c.side === 'testa' ? 'la luna' : 'la falena'}. Il lato fatale era {c.fatal === 'testa' ? 'la luna' : 'la falena'}.</p>
            <p className="tt-ov-hint">{c.success ? 'Il Cercatore supera l’ostacolo: lo Spirito può concedere un indizio o una risorsa.' : 'Lo Spirito può assegnare un Trauma, nascondere un indizio o rendere tutto più difficile.'}</p>
            <p className="hint">Tocca per chiudere</p>
          </div>
        )}
      </div>
    </div>
  )
}

/** Prima di lanciare si sceglie il lato fatale. */
export function CoinSheet({ open, onClose, onFlip, busy, preset }: { open: boolean; onClose: () => void; onFlip: (r: { label: string; fatal: 'testa' | 'croce' }) => void; busy?: boolean; preset?: string }) {
  const [fatal, setFatal] = useState<'testa' | 'croce'>('croce')
  const [label, setLabel] = useState('')
  useEffect(() => { if (open) setLabel(preset ?? '') }, [open, preset])
  return (
    <Sheet open={open} onClose={onClose} title="Moneta del Destino">
      <p className="field-title">Quale lato è fatale?</p>
      <div className="tt-fatal-pick">
        {(['testa', 'croce'] as const).map(s => (
          <button key={s} type="button" className={`tt-fatal ${fatal === s ? 'sel' : ''}`} aria-pressed={fatal === s} onClick={() => setFatal(s)}>
            <span className="tt-mini-coin"><CoinFace side={s} /></span>
            <b>{s === 'testa' ? 'La luna' : 'La falena'}</b>
            <small>{s === 'testa' ? 'testa' : 'croce'}</small>
          </button>
        ))}
      </div>
      <label className="field"><span>La Prova</span>
        <input value={label} onChange={e => setLabel(e.target.value)} maxLength={80} placeholder="Scendere in cantina, resistere alla voce…" />
      </label>
      <button className="btn btn-primary btn-block" disabled={busy} onClick={() => onFlip({ label: label.trim(), fatal })}>{busy ? 'In aria…' : 'Lancia la moneta'}</button>
    </Sheet>
  )
}

export function CoinLog({ rolls, limit = 15, onUndo }: { rolls: Roll[]; limit?: number; onUndo?: (r: Roll) => void }) {
  const list = rolls.filter(r => r.kind === 'coin').slice(0, limit)
  if (!list.length) return <p className="empty">Nessuna Prova ancora.</p>
  return (
    <ol className="tt-log">
      {list.map(r => {
        const c = coinOf(r)!
        return (
          <li key={r.id} className={c.success ? 'ok' : 'ko'}>
            <span className="tt-mini-coin"><CoinFace side={c.side} /></span>
            <span className="tl-main"><b>{r.roller_name}</b>{r.label ? ` ${r.label}` : ''}<small>{c.success ? 'Superata' : 'Fallita'}</small></span>
            <time>{new Date(r.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</time>
            {onUndo && <button className="rl-undo" onClick={() => onUndo(r)}>Elimina</button>}
          </li>
        )
      })}
    </ol>
  )
}
