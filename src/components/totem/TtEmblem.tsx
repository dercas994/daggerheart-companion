import { useId } from 'react'

/**
 * Logo di Totem: una planchette che scivola da sola su una tavoletta,
 * con un occhio nella lente che si guarda intorno e una fiamma di candela.
 */
export function TtEmblem({ size = 72, className = '' }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const glow = `ttg${uid}`, lens = `ttl${uid}`, board = `ttb${uid}`
  return (
    <svg className={`tt-emblem ${className}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <radialGradient id={board} cx=".5" cy=".45" r=".7">
          <stop offset="0" stopColor="#2A1F36" />
          <stop offset="1" stopColor="#0B0A0E" />
        </radialGradient>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="#E9D7FF" stopOpacity=".9" />
          <stop offset=".4" stopColor="#9B6BE8" stopOpacity=".35" />
          <stop offset="1" stopColor="#9B6BE8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={lens} cx=".45" cy=".4" r=".7">
          <stop offset="0" stopColor="#F3ECDD" />
          <stop offset="1" stopColor="#B9AE96" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill={`url(#${board})`} />
      <circle cx="50" cy="50" r="46" fill="none" stroke="#8C6FB8" strokeOpacity=".55" strokeWidth="1.2" />
      {/* lettere appena visibili, come su una tavoletta */}
      <path id={`arc${uid}`} d="M16 58 A36 36 0 0 1 84 58" fill="none" />
      <text className="tt-letters" fontSize="8.5" letterSpacing="2.2" fill="#E9E2D0" fillOpacity=".38">
        <textPath href={`#arc${uid}`} startOffset="50%" textAnchor="middle">ABCDEFGHIJKLM</textPath>
      </text>
      <circle className="tt-aura" cx="50" cy="52" r="30" fill={`url(#${glow})`} />
      <g className="tt-planchette">
        <path d="M50 22 C66 34 74 52 70 68 C67 78 58 81 50 81 C42 81 33 78 30 68 C26 52 34 34 50 22 Z" fill="#E9E2D0" stroke="#1A1320" strokeWidth="1.5" />
        <circle cx="50" cy="56" r="12.5" fill="#1A1320" />
        <circle cx="50" cy="56" r="10.5" fill={`url(#${lens})`} />
        <g className="tt-eye">
          <ellipse cx="50" cy="56" rx="7.5" ry="4.6" fill="#1A1320" />
          <circle className="tt-pupil" cx="50" cy="56" r="2.6" fill="#B98CFF" />
          <circle cx="51.4" cy="54.8" r=".9" fill="#fff" />
        </g>
        <path className="tt-lid" d="M42 56 Q50 47 58 56 Q50 51 42 56Z" fill="#1A1320" />
        <circle cx="50" cy="30" r="1.6" fill="#1A1320" />
        <circle cx="40" cy="74" r="1.6" fill="#1A1320" />
        <circle cx="60" cy="74" r="1.6" fill="#1A1320" />
      </g>
      <g className="tt-flame">
        <ellipse cx="82" cy="24" rx="3.2" ry="6" fill="#F6C86A" />
        <ellipse cx="82" cy="25.5" rx="1.5" ry="3" fill="#FFF3D0" />
      </g>
    </svg>
  )
}
