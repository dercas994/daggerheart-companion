import { useId } from 'react'

/** Braccio di spirale a nastro: sottile al centro e in punta, largo a metà. */
function arm(start: number, turns: number, maxW: number, rIn = 2.5, rOut = 43) {
  const n = 90, a: string[] = [], b: string[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const r = rIn + (rOut - rIn) * Math.pow(t, 1.25)
    const th = start + turns * 2 * Math.PI * (1 - t)
    const w = 0.25 + maxW * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.9)
    const d = w / Math.max(r, 1)
    a.push(`${(50 + r * Math.cos(th)).toFixed(2)} ${(50 + r * Math.sin(th)).toFixed(2)}`)
    b.push(`${(50 + r * Math.cos(th + d)).toFixed(2)} ${(50 + r * Math.sin(th + d)).toFixed(2)}`)
  }
  return `M${a.join(' L')} L${b.reverse().join(' L')} Z`
}

const HOPE_MAIN = arm(0, 1.25, 15)
const FEAR_MAIN = arm(Math.PI, 1.25, 15)
const HOPE_THIN = arm(0.9, 1.4, 4, 4, 42)
const FEAR_THIN = arm(Math.PI + 0.9, 1.4, 4, 4, 42)
const HOPE_FAR = arm(-1, 1.05, 9, 6, 46)
const FEAR_FAR = arm(Math.PI - 1, 1.05, 9, 6, 46)

/** Scintille risucchiate verso il centro: [ritardo s, durata s, angolo di partenza, colore] */
const MOTES: [number, number, number, 'h' | 'f'][] = [
  [0, 5.5, 0, 'h'], [1.1, 6.2, 150, 'f'], [2.3, 5.8, 260, 'h'], [3.4, 6.6, 40, 'f'],
  [4.2, 5.2, 200, 'h'], [0.6, 7, 310, 'f'], [2.9, 6.4, 100, 'h'], [5, 6, 230, 'f'],
]

/**
 * Logo di Daggerheart: il vortice della Dualità. Due bracci, Speranza d'oro e Paura
 * viola, girano verso un nucleo di luce; scintille di entrambi i colori vengono
 * risucchiate dentro. Bracci vicini e lontani girano a velocità diverse.
 */
export function DhEmblem({ size = 72, still = false, className = '' }: { size?: number; still?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '')
  const k = (s: string) => `dh${s}${id}`
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 - 90) * Math.PI / 180
    return { x1: 50 + 40.6 * Math.cos(a), y1: 50 + 40.6 * Math.sin(a), x2: 50 + 43 * Math.cos(a), y2: 50 + 43 * Math.sin(a), hope: i >= 6 }
  })
  return (
    <svg className={`dh-emblem ${still ? 'still' : ''} ${className}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <radialGradient id={k('bg')} cx=".5" cy=".5" r=".55">
          <stop offset="0" stopColor="#3B2A5E" />
          <stop offset=".55" stopColor="#1C1530" />
          <stop offset="1" stopColor="#0E0A16" />
        </radialGradient>
        <radialGradient id={k('hope')} gradientUnits="userSpaceOnUse" cx="50" cy="50" r="44">
          <stop offset="0" stopColor="#FFF6D6" />
          <stop offset=".3" stopColor="#FFD777" />
          <stop offset=".7" stopColor="#E9B949" />
          <stop offset="1" stopColor="#B07A1C" stopOpacity=".5" />
        </radialGradient>
        <radialGradient id={k('fear')} gradientUnits="userSpaceOnUse" cx="50" cy="50" r="44">
          <stop offset="0" stopColor="#F3EAFF" />
          <stop offset=".3" stopColor="#C9A6FF" />
          <stop offset=".7" stopColor="#9A6BE0" />
          <stop offset="1" stopColor="#5A2FA8" stopOpacity=".55" />
        </radialGradient>
        <radialGradient id={k('core')}>
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset=".25" stopColor="#FFF4DA" />
          <stop offset=".6" stopColor="#E7C6FF" stopOpacity=".55" />
          <stop offset="1" stopColor="#9A6BE0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={k('ring')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#E9B949" />
          <stop offset="1" stopColor="#9A6BE0" />
        </linearGradient>
        <filter id={k('glow')} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <clipPath id={k('disk')}><circle cx="50" cy="50" r="42.4" /></clipPath>
      </defs>

      <circle cx="50" cy="50" r="44" fill={`url(#${k('bg')})`} />
      <g clipPath={`url(#${k('disk')})`}>
        <g fill="#F4EEFF">
          <circle cx="24" cy="26" r=".45" opacity=".6" /><circle cx="77" cy="70" r=".5" opacity=".5" /><circle cx="70" cy="22" r=".4" opacity=".55" />
          <circle cx="18" cy="60" r=".4" opacity=".45" /><circle cx="84" cy="44" r=".45" opacity=".5" /><circle cx="36" cy="84" r=".4" opacity=".45" />
        </g>
        {/* bracci lontani: lenti e sfocati */}
        <g className="dh-spin far" opacity=".35" filter={`url(#${k('glow')})`}>
          <path d={HOPE_FAR} fill={`url(#${k('hope')})`} />
          <path d={FEAR_FAR} fill={`url(#${k('fear')})`} />
        </g>
        {/* bracci principali, con un alone sotto */}
        <g className="dh-spin main">
          <g opacity=".7" filter={`url(#${k('glow')})`}>
            <path d={HOPE_MAIN} fill={`url(#${k('hope')})`} />
            <path d={FEAR_MAIN} fill={`url(#${k('fear')})`} />
          </g>
          <path d={HOPE_MAIN} fill={`url(#${k('hope')})`} />
          <path d={FEAR_MAIN} fill={`url(#${k('fear')})`} />
        </g>
        {/* filamenti vicini: più veloci */}
        <g className="dh-spin near" opacity=".85">
          <path d={HOPE_THIN} fill={`url(#${k('hope')})`} />
          <path d={FEAR_THIN} fill={`url(#${k('fear')})`} />
        </g>
        <g className="dh-motes">
          {MOTES.map(([delay, dur, ang, c], i) => (
            <g key={i} transform={`rotate(${ang} 50 50)`}>
              <circle className="dh-mote" cx="50" cy="50" r={c === 'h' ? 1 : .9} fill={c === 'h' ? '#FFE3A0' : '#D9C2FF'}
                style={{ animationDelay: `${delay}s`, animationDuration: `${dur}s` }} />
            </g>
          ))}
        </g>
        <circle className="dh-core" cx="50" cy="50" r="13" fill={`url(#${k('core')})`} />
        <circle cx="50" cy="50" r="2.3" fill="#FFFFFF" />
      </g>

      <circle cx="50" cy="50" r="44" fill="none" stroke={`url(#${k('ring')})`} strokeOpacity=".8" strokeWidth="1.3" />
      <g strokeWidth="1.1" strokeLinecap="round">
        {ticks.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={t.hope ? '#E9B949' : '#B48CF0'} strokeOpacity=".8" />)}
      </g>
    </svg>
  )
}
