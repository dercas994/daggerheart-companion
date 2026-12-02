import { useId } from 'react'

/**
 * Logo di Kids on Brooms: una scopa che taglia il cielo davanti a una falce di luna,
 * con una scia di scintille che si accendono dietro di lei e qualche stella che pulsa.
 */
export function KbEmblem({ size = 72, className = '' }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const sky = `kbs${uid}`, moon = `kbm${uid}`, clip = `kbc${uid}`, cut = `kbx${uid}`
  return (
    <svg className={`kb-emblem ${className}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <radialGradient id={sky} cx=".42" cy=".35" r=".75">
          <stop offset="0" stopColor="#24345E" />
          <stop offset=".65" stopColor="#141E38" />
          <stop offset="1" stopColor="#0B1222" />
        </radialGradient>
        <radialGradient id={moon} cx=".3" cy=".3" r=".9">
          <stop offset="0" stopColor="#FFF1C9" />
          <stop offset=".55" stopColor="#F0CB74" />
          <stop offset="1" stopColor="#C8963B" />
        </radialGradient>
        <clipPath id={clip}><circle cx="50" cy="50" r="46" /></clipPath>
        <mask id={cut}>
          <rect width="100" height="100" fill="#fff" />
          <circle cx="76" cy="27" r="15" fill="#000" />
        </mask>
      </defs>
      <circle cx="50" cy="50" r="46" fill={`url(#${sky})`} />
      <g clipPath={`url(#${clip})`}>
        {/* stelle */}
        {[[22, 22, 1.1, 0], [34, 13, 0.8, 1.2], [15, 44, 0.9, 2.1], [42, 30, 0.7, 0.6], [86, 56, 0.9, 1.7], [60, 12, 0.8, 2.6], [28, 70, 0.7, 3.1]].map(([x, y, r, d], i) => (
          <circle key={i} className="kb-star" cx={x} cy={y} r={r} fill="#FFF6DE" style={{ animationDelay: `${d}s` }} />
        ))}
        <path className="kb-star-big" d="M70 72 l1.2 3.3 3.3 1.2 -3.3 1.2 -1.2 3.3 -1.2 -3.3 -3.3 -1.2 3.3 -1.2z" fill="#FFE7A6" />
        {/* falce di luna */}
        <g className="kb-moon">
          <circle cx="68" cy="33" r="17" fill={`url(#${moon})`} mask={`url(#${cut})`} />
        </g>
        {/* tetti della scuola, in controluce */}
        <path d="M4 92 V78 l7-9 7 9 V74 h6 V64 l6-10 6 10 V74 h5 v-7 l5-7 5 7 V82 h8 V70 l8-12 8 12 V82 h6 V76 l6-7 6 7 V92z" fill="#070B16" />
        <rect x="35" y="64" width="1.8" height="2.6" fill="#F6C86A" className="kb-window" />
        <rect x="62.5" y="71" width="1.8" height="2.6" fill="#F6C86A" className="kb-window" style={{ animationDelay: '1.3s' }} />
      </g>
      {/* la scopa con la sua scia */}
      <g className="kb-flight">
        {/* scia di scintille: si accendono una dopo l'altra, dalla scopa all'indietro */}
        {[[33, 57.2, 1.5], [28, 60, 1.25], [23, 62.6, 1.05], [18, 64.4, 0.85], [13, 65.5, 0.7], [8.5, 66, 0.55]].map(([x, y, r], i) => (
          <circle key={i} className="kb-spark" cx={x} cy={y} r={r} fill="#FFE7A6" style={{ animationDelay: `${i * 0.16}s` }} />
        ))}
        <path className="kb-spark" d="M25 55.6 l.7 1.7 1.7.7 -1.7.7 -.7 1.7 -.7 -1.7 -1.7 -.7 1.7 -.7z" fill="#FFF6DE" style={{ animationDelay: '.35s' }} />
        <path className="kb-spark" d="M15 69 l.6 1.4 1.4.6 -1.4.6 -.6 1.4 -.6 -1.4 -1.4 -.6 1.4 -.6z" fill="#FFF6DE" style={{ animationDelay: '.75s' }} />
        <g transform="rotate(-24 50 54)">
          <rect x="34" y="52.8" width="40" height="2.6" rx="1.3" fill="#8A5A2E" />
          <rect x="34" y="52.8" width="40" height="1" rx=".5" fill="#B57D46" />
          {/* setole */}
          <path d="M34 54 L22 46 Q18 54 22 62 Z" fill="#D8A04F" />
          <path d="M34 54 L24 49 M34 54 L22.5 54 M34 54 L24 59" stroke="#8C5E22" strokeWidth=".8" strokeLinecap="round" />
          <rect x="32" y="51.6" width="3.2" height="5" rx="1" fill="#B5473A" />
          {/* mantello del pilota: un triangolo che sventola */}
          <path className="kb-cape" d="M56 52.8 Q60 44 66 41 Q63 47 64 52.8 Z" fill="#B5473A" />
          <circle cx="62.5" cy="42.5" r="3" fill="#F2E8D5" />
          <path d="M59.4 41.6 Q62.5 34.5 66 41.2 Z" fill="#1B2547" />
        </g>
      </g>
      <circle cx="50" cy="50" r="46" fill="none" stroke="#D6A84A" strokeOpacity=".55" strokeWidth="1.2" />
    </svg>
  )
}
