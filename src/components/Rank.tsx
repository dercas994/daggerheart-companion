import { useEffect, useRef, useState, type CSSProperties } from 'react'

/** Rango dal livello (1: liv. 1, 2: liv. 2–4, 3: liv. 5–7, 4: liv. 8–10). */
export const rankOf = (level: number) => (level <= 1 ? 1 : level <= 4 ? 2 : level <= 7 ? 3 : 4)
export const ROMAN = ['', 'I', 'II', 'III', 'IV']

// piccole rune disegnate a tratti (inventate), per la cornice del rango 4
const RUNES = [
  'M0 0 L0 6 M0 1 L3 3', 'M0 0 L0 6 M0 0 L3 2 L0 4', 'M0 6 L1.5 0 L3 6', 'M1.5 0 L1.5 6 M0 2 L3 4',
  'M0 0 L3 6 M3 0 L0 6', 'M0 0 L0 6 M0 3 L3 0 M0 3 L3 6', 'M0 6 L0 0 L3 3 L3 6', 'M1.5 0 L0 3 L1.5 6 L3 3 Z',
]

function ringBox(size?: number) {
  if (!size) return { viewBox: '-14 -14 128 128' }
  const pad = Math.round(size * 0.14)
  const vb = (pad * 100) / size
  return { viewBox: `${-vb} ${-vb} ${100 + 2 * vb} ${100 + 2 * vb}`, style: { inset: 'auto', left: -pad, top: -pad, width: size + 2 * pad, height: size + 2 * pad } }
}

/** Anello decorato attorno al ritratto: più ricco a ogni rango. */
export function RankRing({ tier, size }: { tier: number; size?: number }) {
  if (tier <= 1) return null
  const studs = tier === 2 ? [0, 90, 180, 270] : tier === 3 ? [45, 135, 225, 315] : [0, 45, 90, 135, 180, 225, 270, 315]
  return (
    // con la misura nota, l'anello si allinea ai pixel interi (niente sfasamenti a zoom 100%)
    <svg className={`rank-ring t${tier}`} aria-hidden="true" {...ringBox(size)}>
      {tier === 4 && (
        <defs>
          <linearGradient id="rk-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFE9A8" /><stop offset="0.5" stopColor="#E9B949" /><stop offset="1" stopColor="#9A6B1A" />
          </linearGradient>
        </defs>
      )}
      <circle cx="50" cy="50" r="56" className="rk-line" />
      {tier === 3 && <circle cx="50" cy="50" r="60.5" className="rk-dash" />}
      {tier === 4 && (
        <g className="rk-runes">
          {Array.from({ length: 16 }, (_, i) => (
            <path key={i} d={RUNES[i % RUNES.length]} transform={`rotate(${i * 22.5 + 11} 50 50) translate(48.5 -14)`} />
          ))}
        </g>
      )}
      {studs.map(a => (
        <g key={a} transform={`rotate(${a} 50 50)`}>
          {tier === 2
            ? <circle cx="50" cy="-6" r="2.6" className="rk-stud" />
            : <path d="M50 -10.5 L53.2 -6 L50 -1.5 L46.8 -6 Z" className="rk-stud" />}
        </g>
      ))}
    </svg>
  )
}

/** Angoli decorati sopra il ritratto grande del personaggio. */
export function RankCorners({ tier }: { tier: number }) {
  if (tier <= 1) return null
  const corner = (
    <svg viewBox="0 0 60 60" className="rk-corner-svg" aria-hidden="true">
      <path d="M4 56 L4 4 L56 4" className="rk-line" />
      {tier >= 3 && <path d="M10 46 L10 10 L46 10" className="rk-thin" />}
      {tier >= 3 && <path d="M4 4 C 16 4, 20 12, 20 20 C 12 20, 4 16, 4 4 Z" className="rk-fill" />}
      {tier === 4 && <path d="M30 4 L34 -1 L38 4 L34 9 Z M4 30 L-1 34 L4 38 L9 34 Z" className="rk-gem" />}
    </svg>
  )
  return (
    <div className={`rank-corners t${tier}`} aria-hidden="true">
      <span className="rk-c tl">{corner}</span>
      <span className="rk-c tr">{corner}</span>
      {tier === 4 && (
        <svg className="rk-crest" viewBox="0 0 120 24" aria-hidden="true">
          <path d="M0 12 L44 12 M76 12 L120 12" className="rk-thin" />
          <path d="M60 1 L68 12 L60 23 L52 12 Z" className="rk-gem" />
          <circle cx="47" cy="12" r="2" className="rk-gem" /><circle cx="73" cy="12" r="2" className="rk-gem" />
        </svg>
      )}
    </div>
  )
}

/** Medaglione testuale del rango, accanto alla classe. */
export function RankBadge({ level, style }: { level: number; style?: CSSProperties }) {
  const t = rankOf(level)
  return <span className={`rank-badge t${t}`} style={style} title={`Rango ${t}`}>Rango {ROMAN[t]}</span>
}

/** Quando il personaggio sale di livello: raggi d'oro e, se cambia rango, la nuova cornice. */
export function LevelUpFx({ level, name }: { level: number; name: string }) {
  const prev = useRef(level)
  const [fx, setFx] = useState<{ id: number; level: number; newRank: number | null } | null>(null)
  useEffect(() => {
    const before = prev.current
    prev.current = level
    if (level <= before) return
    const newRank = rankOf(level) > rankOf(before) ? rankOf(level) : null
    const id = Date.now()
    setFx({ id, level, newRank })
    navigator.vibrate?.([30, 40, 30, 40, 120])
    const t = setTimeout(() => setFx(f => (f?.id === id ? null : f)), newRank ? 5200 : 3800)
    return () => clearTimeout(t)
  }, [level])
  if (!fx) return null
  return (
    <div className={`lvup ${fx.newRank ? 'rank-up' : ''}`} key={fx.id} onClick={() => setFx(null)} role="status" aria-live="polite">
      <div className="lvup-rays" />
      <div className="lvup-core">
        {fx.newRank && (
          <div className="lvup-medal">
            <svg viewBox="-14 -14 128 128" className="lvup-ring-svg"><circle cx="50" cy="50" r="50" className="lvup-disc" /></svg>
            <RankRing tier={fx.newRank} />
            <b>{ROMAN[fx.newRank]}</b>
          </div>
        )}
        <p className="lvup-name">{name}</p>
        <p className="lvup-title">Livello {fx.level}</p>
        {fx.newRank && <p className="lvup-sub">Rango {fx.newRank} raggiunto</p>}
      </div>
    </div>
  )
}
