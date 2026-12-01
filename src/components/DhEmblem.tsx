import { useId } from 'react'

/**
 * Logo di Daggerheart: un pugnale con l'elsa a forma di cuore, metà Speranza (oro)
 * e metà Paura (viola). Dietro, il vortice della Dualità; ai lati salgono scintille
 * di Speranza e scendono fili di Paura. Il cuore batte, la lama manda un lampo.
 */
export function DhEmblem({ size = 72, still = false, className = '' }: { size?: number; still?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '')
  const k = (s: string) => `dh${s}${id}`
  // dodici tacche come le facce del d12: metà d'oro, metà viola
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 - 90) * Math.PI / 180
    const r1 = 40.2, r2 = 43
    return { x1: 50 + r1 * Math.cos(a), y1: 50 + r1 * Math.sin(a), x2: 50 + r2 * Math.cos(a), y2: 50 + r2 * Math.sin(a), hope: i >= 6 }
  })
  return (
    <svg className={`dh-emblem ${still ? 'still' : ''} ${className}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <radialGradient id={k('bg')} cx=".5" cy=".42" r=".7">
          <stop offset="0" stopColor="#3A2A58" />
          <stop offset=".6" stopColor="#1B1529" />
          <stop offset="1" stopColor="#0F0A17" />
        </radialGradient>
        <linearGradient id={k('hope')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF0BF" />
          <stop offset=".5" stopColor="#E9B949" />
          <stop offset="1" stopColor="#A8721A" />
        </linearGradient>
        <linearGradient id={k('fear')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E3D0FF" />
          <stop offset=".5" stopColor="#9A6BE0" />
          <stop offset="1" stopColor="#4E2794" />
        </linearGradient>
        <linearGradient id={k('ring')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#E9B949" />
          <stop offset="1" stopColor="#9A6BE0" />
        </linearGradient>
        <linearGradient id={k('steel')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8C86A6" />
          <stop offset=".48" stopColor="#F1EDFF" />
          <stop offset=".52" stopColor="#C9C2E6" />
          <stop offset="1" stopColor="#6E6790" />
        </linearGradient>
        <linearGradient id={k('glint')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".95" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={k('gem')}>
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset=".5" stopColor="#FFF4DA" />
          <stop offset="1" stopColor="#E7C6FF" />
        </radialGradient>
        <radialGradient id={k('halo')}>
          <stop offset="0" stopColor="#FFF4DA" stopOpacity=".55" />
          <stop offset=".45" stopColor="#C9A6FF" stopOpacity=".2" />
          <stop offset="1" stopColor="#9A6BE0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={k('arm')} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#FFD877" />
          <stop offset="1" stopColor="#C9A6FF" />
        </linearGradient>
        <filter id={k('soft')} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" /></filter>
        <clipPath id={k('disk')}><circle cx="50" cy="50" r="42" /></clipPath>
        <clipPath id={k('left')}><rect x="0" y="0" width="50" height="100" /></clipPath>
        <clipPath id={k('right')}><rect x="50" y="0" width="50" height="100" /></clipPath>
        <clipPath id={k('blade')}><path d={BLADE} /></clipPath>
      </defs>

      <circle cx="50" cy="50" r="44" fill={`url(#${k('bg')})`} />
      <g clipPath={`url(#${k('disk')})`}>
        {/* il vortice della Dualità */}
        <g className="dh-swirl">
          <path d="M50 6 A44 44 0 0 0 50 94 A22 22 0 0 0 50 50 A22 22 0 0 1 50 6 Z" fill="#E9B949" opacity=".17" />
          <path d="M50 94 A44 44 0 0 0 50 6 A22 22 0 0 0 50 50 A22 22 0 0 1 50 94 Z" fill="#9A6BE0" opacity=".2" />
          <path d="M50 94 A22 22 0 0 1 50 50 A22 22 0 0 0 50 6" fill="none" stroke={`url(#${k('arm')})`} strokeWidth="3.2" opacity=".35" filter={`url(#${k('soft')})`} />
          <path d="M50 94 A22 22 0 0 1 50 50 A22 22 0 0 0 50 6" fill="none" stroke={`url(#${k('arm')})`} strokeWidth=".9" opacity=".9" />
          <g fill="#F4EEFF">
            <circle cx="30" cy="22" r=".5" opacity=".7" /><circle cx="72" cy="66" r=".6" opacity=".6" /><circle cx="64" cy="78" r=".4" opacity=".5" />
            <circle cx="22" cy="44" r=".4" opacity=".5" /><circle cx="80" cy="52" r=".5" opacity=".6" /><circle cx="38" cy="84" r=".4" opacity=".5" />
          </g>
        </g>
        <circle cx="50" cy="40" r="30" fill={`url(#${k('halo')})`} className="dh-halo" />
        {/* scintille di Speranza a sinistra, fili di Paura a destra */}
        <g className="dh-motes">
          <circle className="m h1" cx="24" cy="74" r="1.2" fill="#FFE3A0" />
          <circle className="m h2" cx="31" cy="80" r=".9" fill="#FFE3A0" />
          <circle className="m h3" cx="19" cy="62" r=".8" fill="#FFE3A0" />
          <circle className="m f1" cx="76" cy="26" r="1.2" fill="#D9C2FF" />
          <circle className="m f2" cx="69" cy="20" r=".9" fill="#D9C2FF" />
          <circle className="m f3" cx="81" cy="38" r=".8" fill="#D9C2FF" />
        </g>
      </g>

      <circle cx="50" cy="50" r="44" fill="none" stroke={`url(#${k('ring')})`} strokeOpacity=".75" strokeWidth="1.3" />
      <g strokeWidth="1.1" strokeLinecap="round">
        {ticks.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={t.hope ? '#E9B949' : '#B48CF0'} strokeOpacity=".8" />)}
      </g>

      {/* il pugnale */}
      <g className="dh-dagger">
        <path d={BLADE} fill={`url(#${k('steel')})`} />
        <path d="M50 49 V83" stroke="#5E5680" strokeWidth=".6" strokeOpacity=".7" />
        <g clipPath={`url(#${k('blade')})`}>
          <rect className="dh-glint" x="44" y="30" width="12" height="10" fill={`url(#${k('glint')})`} />
        </g>
        {/* impugnatura e pomolo sopra il cuore */}
        <rect x="47.9" y="13.5" width="4.2" height="11" rx="1.2" fill="#3A2C52" />
        <path d="M47.9 16 h4.2 M47.9 18.6 h4.2 M47.9 21.2 h4.2" stroke="#E9B949" strokeWidth=".55" strokeOpacity=".8" />
        <circle cx="50" cy="12.2" r="2.6" fill={`url(#${k('hope')})`} />
        <circle cx="50" cy="12.2" r="1" fill="#FFF7DE" />
        {/* l'elsa: un cuore metà Speranza e metà Paura */}
        <g className="dh-heart">
          <path d={HEART} fill={`url(#${k('hope')})`} clipPath={`url(#${k('left')})`} />
          <path d={HEART} fill={`url(#${k('fear')})`} clipPath={`url(#${k('right')})`} />
          <path d={HEART} fill="none" stroke="#1B1529" strokeOpacity=".55" strokeWidth=".7" />
          <path d="M50 26.5 V50" stroke="#1B1529" strokeOpacity=".35" strokeWidth=".6" />
          {/* gemma a faccia di d12 */}
          <path className="dh-gem" d="M50 30.6 L54.2 33.7 L52.6 38.6 H47.4 L45.8 33.7 Z" fill={`url(#${k('gem')})`} stroke="#fff" strokeOpacity=".7" strokeWidth=".4" />
        </g>
      </g>
    </svg>
  )
}

const HEART = 'M50 51 C43 45.5 33.5 40 33.5 31.5 C33.5 25.8 37.8 22 42.8 22 C46.2 22 48.6 24 50 26.6 C51.4 24 53.8 22 57.2 22 C62.2 22 66.5 25.8 66.5 31.5 C66.5 40 57 45.5 50 51 Z'
const BLADE = 'M46.2 44 L53.8 44 L52.6 78 L50 89 L47.4 78 Z'
