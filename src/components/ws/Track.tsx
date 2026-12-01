import type { Box } from '../../lib/wildsea'
import { nextBox } from '../../lib/wildsea'

const STATE = ['libera', 'segnata', 'bruciata']

/**
 * Tracciato a caselle: un tocco segna (/), un secondo brucia (X), un terzo libera.
 * Senza onChange è solo da leggere.
 */
export function Track({ track, onChange, label, size = 'md' }: { track: Box[]; onChange?: (t: Box[]) => void; label: string; size?: 'sm' | 'md' }) {
  return (
    <span className={`ws-track ${size}`} role="group" aria-label={label}>
      {track.map((b, i) => {
        const cls = `ws-box b${b}`
        const mark = <svg viewBox="0 0 20 20" aria-hidden="true">{b >= 1 && <path d="M5 15 15 5" />}{b === 2 && <path d="M5 5 15 15" />}</svg>
        return onChange
          ? <button key={i} type="button" className={cls} aria-label={`${label}, casella ${i + 1}: ${STATE[b]}`}
              onClick={() => { const t = track.slice(); t[i] = nextBox(b); onChange(t) }}>{mark}</button>
          : <span key={i} className={cls} aria-label={`casella ${i + 1}: ${STATE[b]}`}>{mark}</span>
      })}
    </span>
  )
}

/** Gradi 0-3 di un'abilità o di una lingua, come pallini. */
export function Ranks({ value, max = 3, onChange, label }: { value: number; max?: number; onChange?: (n: number) => void; label: string }) {
  return (
    <span className="ws-ranks" role="group" aria-label={`${label}: ${value} su ${max}`}>
      {Array.from({ length: max }, (_, i) => {
        const on = i < value
        return onChange
          ? <button key={i} type="button" className={`ws-rank ${on ? 'on' : ''}`} aria-label={`${label} grado ${i + 1}`} aria-pressed={on}
              onClick={() => onChange(on && i === value - 1 ? i : i + 1)} />
          : <span key={i} className={`ws-rank ${on ? 'on' : ''}`} />
      })}
    </span>
  )
}
