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
        {/* la nave attraversa le chiome da sinistra a destra e sparisce oltre il bordo: scafo di legno, fasce d'ottone, ruota a ingranaggio e un fumaiolo che sbuffa */}
        <g className="ws-voyage">
          <g className="ws-boat">
            <g className="ws-smoke" fill="#D9D2BF">
              <circle className="s1" cx="4" cy="-12.5" r="1.6" />
              <circle className="s2" cx="4" cy="-12.5" r="1.6" />
              <circle className="s3" cx="4" cy="-12.5" r="1.6" />
            </g>
            <path d="M-4 -3 V-19.5" stroke="#3A2A20" strokeWidth="1" />
            <path d="M-3.4 -18.5 Q3.5 -13 -3.4 -6.5 Z" fill="#E8DCC3" />
            <path d="M-4 -19.5 L1.2 -18.5 L-4 -17.5 Z" fill="#E05A47" />
            <rect x="2.3" y="-11.5" width="3.4" height="8.5" rx=".5" fill="#2E211A" />
            <rect x="2" y="-10" width="4" height="1.1" fill="#E9C46A" />
            <rect x="-10.5" y="-6.5" width="9" height="3.8" rx=".7" fill="#7A5233" />
            <circle cx="-8" cy="-4.6" r=".7" fill="#FFE9A6" /><circle cx="-5.5" cy="-4.6" r=".7" fill="#FFE9A6" /><circle cx="-3" cy="-4.6" r=".7" fill="#FFE9A6" />
            <path d="M12 -2.6 L17.5 -5" stroke="#3A2A20" strokeWidth="1" strokeLinecap="round" />
            <path d="M-13.5 -3 H12.5 Q15.5 -3 14.2 -0.8 L11 4.2 Q10.2 5.2 8.5 5.2 H-10.5 Q-12.4 5.2 -12.9 3.4 Z" fill="#5A3A22" />
            <path d="M-13.2 -1.3 H14" stroke="#E9C46A" strokeWidth=".8" />
            <circle cx="-4" cy="1.6" r=".8" fill="#F2D27A" /><circle cx="1" cy="1.6" r=".8" fill="#F2D27A" /><circle cx="6" cy="1.6" r=".8" fill="#F2D27A" />
            <g transform="translate(-12.5 0.5)"><g className="ws-gear">
              <circle r="3.4" fill="#2E211A" stroke="#E9C46A" strokeWidth=".8" strokeDasharray="1.2 .9" />
              <path d="M-2.6 0 H2.6 M0 -2.6 V2.6 M-1.8 -1.8 L1.8 1.8 M-1.8 1.8 L1.8 -1.8" stroke="#E9C46A" strokeWidth=".5" />
              <circle r=".8" fill="#E9C46A" />
            </g></g>
          </g>
        </g>
        <path className="ws-wave w1" d={canopy(80, 9, 33.333)} fill="#7FAE4C" />
        <path className="ws-wave w0" d={canopy(90, 6, 20)} fill="#C9DB86" opacity=".9" />
      </g>
      <circle cx="50" cy="50" r="44" fill="none" stroke="#E9C46A" strokeOpacity=".55" strokeWidth="1.2" />
      {/* i viticci scavalcano il bordo: le foglie stanno sugli steli e si muovono con loro */}
      <g className="ws-vines" fill="none" stroke="#9CC95A" strokeWidth="2.4" strokeLinecap="round">
        <g className="ws-vine-g v1">
          <path className="ws-vine" pathLength={1} d="M30 84 C16 76 4 62 7 46 C9 33 21 30 23 39 C25 46 16 48 15 42" />
          <Leaf c="l1" x={7.4} y={57.6} a={-150} />
        </g>
        <g className="ws-vine-g v2">
          <path className="ws-vine" pathLength={1} d="M70 86 C86 82 99 68 95 52 C92 41 81 43 83 51 C84 55 89 54 89 50" />
          <Leaf c="l2" x={95} y={63.5} a={-30} />
        </g>
        <g className="ws-vine-g v3">
          <path className="ws-vine" pathLength={1} d="M48 74 C45 50 55 24 74 10 C83 4 93 8 89 15 C86 20 80 17 82 13" />
          <Leaf c="l4" x={52.8} y={38.2} a={-120} />
          <Leaf c="l3" x={61.5} y={22.5} a={-8} />
        </g>
      </g>
    </svg>
  )
}

/** Foglia attaccata allo stelo: la base è nel punto (x, y) e punta nella direzione a (gradi). */
function Leaf({ c, x, y, a }: { c: string; x: number; y: number; a: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <path className={`ws-leaf ${c}`} d="M0 0 Q3 -3.6 8.5 0 Q3 3.6 0 0 Z" fill="#B7DB6E" stroke="none" />
    </g>
  )
}
