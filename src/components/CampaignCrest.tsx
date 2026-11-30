/** Stemma della campagna: scudo partito con due colori ricavati dal nome, e l'iniziale. */
const HERALDRY = ['#8E2F3A', '#2F4E8E', '#2F6B4A', '#6B3F8E', '#8E6A2F', '#2F6E78', '#7A2F62', '#4A4A6B']
function Shield({ name }: { name: string }) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const a = HERALDRY[h % HERALDRY.length]
  let b = HERALDRY[(h >>> 5) % HERALDRY.length]
  if (b === a) b = HERALDRY[(h + 3) % HERALDRY.length]
  const kind = (h >>> 9) % 3 // partito, troncato, inquartato
  return (
    <svg className="camp-shield" viewBox="0 0 40 46" aria-hidden="true">
      <defs><clipPath id={`sh${h}`}><path d="M3 3h34v18c0 12-8 19-17 23C11 40 3 33 3 21z" /></clipPath></defs>
      <g clipPath={`url(#sh${h})`}>
        <rect width="40" height="46" fill={a} />
        {kind === 0 && <rect x="20" width="20" height="46" fill={b} />}
        {kind === 1 && <rect y="21" width="40" height="25" fill={b} />}
        {kind === 2 && <><rect x="20" width="20" height="21" fill={b} /><rect y="21" width="20" height="25" fill={b} /></>}
      </g>
      <path className="camp-shield-rim" d="M3 3h34v18c0 12-8 19-17 23C11 40 3 33 3 21z" />
      <text x="20" y="23" dominantBaseline="central" textAnchor="middle">{name.trim().charAt(0).toUpperCase()}</text>
    </svg>
  )
}

/** Logo della campagna se il master ne ha caricato uno, altrimenti lo stemma. */
export function CampaignCrest({ name, logo, size }: { name: string; logo?: string | null; size?: 'lg' }) {
  return logo
    ? <img className={`camp-logo ${size ?? ''}`} src={logo} alt="" aria-hidden="true" loading="lazy" />
    : <span className={`camp-crest ${size ?? ''}`}><Shield name={name} /></span>
}
