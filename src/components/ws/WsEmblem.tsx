import { useId } from 'react'

/** Cresta frondosa che si ripete: due periodi da 100 così lo scorrimento torna su se stesso. */
function canopy(y: number, amp: number, step: number) {
  let d = `M-100 ${y}`
  for (let x = -100; x < 200; x += step) {
    const mid = x + step / 2
    // foglia: la cresta sale a punta e ricade arrotondata
    d += ` Q${mid - step * 0.18} ${y - amp * 1.25} ${mid} ${y - amp} Q${x + step * 0.92} ${y - amp * 0.35} ${x + step} ${y}`
  }
  return d + ' L200 110 L-100 110 Z'
}

/**
 * Logo di The Wildsea: il Selvapelago, un mare di chiome che ondeggia,
 * una lucciola che lo illumina e viticci che crescono oltre il bordo.
 */
export function WsEmblem({ size = 72, still = false, className = '' }: { size?: number; still?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const disk = `wsd${uid}`, sky = `wss${uid}`, glow = `wsg${uid}`
  return (
    <svg className={`ws-emblem ${still ? 'still' : ''} ${className}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <radialGradient id={sky} cx=".62" cy=".3" r=".9">
          <stop offset="0" stopColor="#3E5A2E" />
          <stop offset=".55" stopColor="#1B2C1F" />
          <stop offset="1" stopColor="#0D1610" />
        </radialGradient>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="#FFF3C4" />
          <stop offset=".3" stopColor="#F2B743" />
          <stop offset="1" stopColor="#F2B743" stopOpacity="0" />
        </radialGradient>
        <clipPath id={disk}><circle cx="50" cy="50" r="44" /></clipPath>
      </defs>
      <circle cx="50" cy="50" r="44" fill={`url(#${sky})`} />
      <g clipPath={`url(#${disk})`}>
        <g className="ws-fly">
          <circle cx="66" cy="34" r="16" fill={`url(#${glow})`} opacity=".55" />
          <circle cx="66" cy="34" r="2.6" fill="#FFE9A6" />
        </g>
        <path className="ws-wave w3" d={canopy(58, 7, 20)} fill="#2F4A26" />
        <path className="ws-wave w2" d={canopy(68, 8, 25)} fill="#4D7A35" />
        <path className="ws-wave w1" d={canopy(80, 9, 33.333)} fill="#7FAE4C" />
        <path className="ws-wave w0" d={canopy(90, 6, 20)} fill="#C9DB86" opacity=".9" />
      </g>
      <circle cx="50" cy="50" r="44" fill="none" stroke="#E9C46A" strokeOpacity=".55" strokeWidth="1.2" />
      {/* i viticci scavalcano il bordo: la natura non sta dentro le righe */}
      <g className="ws-vines" fill="none" stroke="#9CC95A" strokeWidth="2.4" strokeLinecap="round">
        <path className="ws-vine v1" pathLength={1} d="M30 84 C16 76 4 62 7 46 C9 33 21 30 23 39 C25 46 16 48 15 42" />
        <path className="ws-vine v2" pathLength={1} d="M70 86 C86 82 99 68 95 52 C92 41 81 43 83 51 C84 55 89 54 89 50" />
        <path className="ws-vine v3" pathLength={1} d="M48 74 C45 50 55 24 74 10 C83 4 93 8 89 15 C86 20 80 17 82 13" />
      </g>
      <g className="ws-leaves" fill="#B7DB6E">
        <path className="ws-leaf l1" d="M11 56 q-7 -2 -9 -8 q7 0 9 8z" />
        <path className="ws-leaf l2" d="M93 62 q7 -1 9 -7 q-7 -1 -9 7z" />
        <path className="ws-leaf l3" d="M62 22 q2 -7 8 -9 q0 7 -8 9z" />
        <path className="ws-leaf l4" d="M47 44 q-6 -3 -6 -9 q6 2 6 9z" />
      </g>
    </svg>
  )
}
