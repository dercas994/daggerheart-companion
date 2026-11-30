import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'

/** Generatore pseudo-casuale con seme: le stesse crepe a ogni render della stessa scheda. */
function rng(seed: string) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 }
}

/**
 * Crepe di vetro che partono da un punto (l'ultimo cuore) e si allargano sulla scheda.
 * Si disegnano quando compaiono; poi restano finché il PG è a terra.
 */
export function DeathCrack({ seed, x, y, label = 'Mossa di morte' }: { seed: string; x: number; y: number; label?: string }) {
  const lines = useMemo(() => {
    const r = rng(seed)
    const out: { d: string; delay: number; w: number }[] = []
    const n = 9
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.5
      let px = x, py = y, ang = a
      let d = `M${px.toFixed(1)},${py.toFixed(1)}`
      const segs = 4 + Math.floor(r() * 4)
      for (let s = 0; s < segs; s++) {
        ang += (r() - 0.5) * 0.9
        const len = 6 + r() * 14
        px += Math.cos(ang) * len; py += Math.sin(ang) * len * 0.75
        d += ` L${px.toFixed(1)},${py.toFixed(1)}`
        // ramificazioni corte
        if (r() < 0.35) {
          const b = ang + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.6), bl = 4 + r() * 8
          out.push({ d: `M${px.toFixed(1)},${py.toFixed(1)} L${(px + Math.cos(b) * bl).toFixed(1)},${(py + Math.sin(b) * bl * 0.75).toFixed(1)}`, delay: 0.15 + s * 0.06, w: 0.5 })
        }
      }
      out.push({ d, delay: r() * 0.12, w: 0.9 + r() * 0.5 })
    }
    // anello d'impatto
    const ring: string[] = []
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2, rr = 3.5 + r() * 2
      ring.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr * 0.75).toFixed(1)}`)
    }
    out.push({ d: `M${ring.join(' L')}`, delay: 0, w: 0.7 })
    return out
  }, [seed, x, y])

  return (
    <div className="death-crack" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {lines.map((l, i) => <path key={i} d={l.d} pathLength={1} style={{ animationDelay: `${l.delay}s`, strokeWidth: l.w }} vectorEffect="non-scaling-stroke" />)}
      </svg>
      <span className="dc-label">{label}</span>
    </div>
  )
}

/** Cenere che si stacca dalla scheda di un avversario sconfitto e scivola via. */
export function AshBurst({ id }: { id: string }) {
  const bits = useMemo(() => {
    const r = rng(id)
    return Array.from({ length: 60 }, (_, i) => {
      const x = r() * 100
      // i frammenti si staccano seguendo il fronte che brucia da sinistra a destra
      return { k: i, x, y: r() * 100, s: 3 + r() * 6, dx: 30 + r() * 90, dy: -30 + r() * 80, delay: (x / 100) * 1.1 + r() * 0.2, dur: 1.2 + r() * 1.2 }
    })
  }, [id])
  return (
    <div className="ash-burst" aria-hidden="true">
      {bits.map(b => (
        <i key={b.k} style={{ left: `${b.x}%`, top: `${b.y}%`, width: b.s, height: b.s, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, ['--dx' as any]: `${b.dx}px`, ['--dy' as any]: `${b.dy}px` }} />
      ))}
    </div>
  )
}

/**
 * Riposo lungo: la pagina passa alla notte, la luna attraversa il cielo,
 * poi torna l'alba. Non blocca nulla e si chiude da sola.
 */
export function LongRestSky({ run, onDone }: { run: number; onDone: () => void }) {
  const stars = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ k: i, x: Math.random() * 100, y: Math.random() * 60, s: 1 + Math.random() * 2.2, d: Math.random() * 1.5 })), [run])
  const done = useRef(onDone); done.current = onDone
  useEffect(() => {
    if (!run) return
    const t = setTimeout(() => done.current(), 4600)
    return () => clearTimeout(t)
  }, [run])
  if (!run) return null
  return (
    <div className="rest-sky" key={run} aria-hidden="true" onClick={() => done.current()}>
      <div className="rs-night" />
      {stars.map(s => <i key={s.k} className="rs-star" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${0.4 + s.d}s` }} />)}
      <div className="rs-moon-path"><span className="rs-moon" /></div>
      <div className="rs-dawn" />
      <div className="rs-sun" />
      <p className="rs-text">Riposo lungo</p>
    </div>
  )
}

/** Restituisce un numero che cambia ogni volta che il valore cresce (per far ripartire un effetto). */
export function useRise(value: number | undefined) {
  const prev = useRef(value)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (prev.current !== undefined && value !== undefined && value > prev.current) setTick(Date.now())
    prev.current = value
  }, [value])
  return tick
}

/** Riposo breve: un piccolo falò si accende, scoppietta e si spegne. */
export function Campfire({ run, onDone }: { run: number; onDone: () => void }) {
  const sparks = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ k: i, x: -18 + Math.random() * 36, d: Math.random() * 1.6, s: 2 + Math.random() * 2.5, dx: -20 + Math.random() * 40 })), [run])
  const done = useRef(onDone); done.current = onDone
  useEffect(() => {
    if (!run) return
    const t = setTimeout(() => done.current(), 3400)
    return () => clearTimeout(t)
  }, [run])
  if (!run) return null
  return (
    <div className="campfire" key={run} aria-hidden="true" onClick={() => done.current()}>
      <div className="cf-glow" />
      <div className="cf-scene">
        <svg className="cf-svg" viewBox="-60 -90 120 110">
          <defs>
            <radialGradient id="cfFlame" cx="50%" cy="80%" r="70%"><stop offset="0" stopColor="#FFF6C8" /><stop offset=".35" stopColor="#FFD35A" /><stop offset=".75" stopColor="#F07B2A" /><stop offset="1" stopColor="#C2361E" /></radialGradient>
            <linearGradient id="cfLog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8A5A34" /><stop offset="1" stopColor="#4A2C18" /></linearGradient>
          </defs>
          {/* pietre */}
          {[-44, -30, -14, 2, 18, 33, 46].map((x, i) => <ellipse key={i} cx={x} cy={12 + (i % 2) * 2} rx="8" ry="5" fill={i % 2 ? '#4C4458' : '#5D5468'} />)}
          {/* ceppi */}
          <rect x="-38" y="-2" width="76" height="11" rx="5.5" fill="url(#cfLog)" transform="rotate(14)" />
          <rect x="-38" y="-2" width="76" height="11" rx="5.5" fill="url(#cfLog)" transform="rotate(-14)" />
          <circle cx="-34" cy="-6" r="3.6" fill="#C08A5A" /><circle cx="35" cy="-6" r="3.6" fill="#C08A5A" />
          {/* fiamme */}
          <g className="cf-flames">
            <path className="cf-f f1" d="M0,-2 C-26,-6 -20,-36 -4,-52 C-8,-36 6,-34 4,-58 C22,-40 26,-12 0,-2Z" fill="url(#cfFlame)" />
            <path className="cf-f f2" d="M-6,-2 C-22,-8 -18,-28 -10,-38 C-8,-26 -2,-26 -4,-40 C8,-28 10,-8 -6,-2Z" fill="#FFB23E" opacity=".85" />
            <path className="cf-f f3" d="M7,-2 C-6,-8 -2,-24 6,-34 C8,-24 14,-22 14,-32 C22,-18 18,-6 7,-2Z" fill="#FFE27A" opacity=".9" />
          </g>
        </svg>
        {sparks.map(s => <i key={s.k} className="cf-spark" style={{ left: `calc(50% + ${s.x}px)`, width: s.s, height: s.s, animationDelay: `${0.5 + s.d}s`, ['--dx' as string]: `${s.dx}px` }} />)}
      </div>
      <p className="cf-text">Riposo breve</p>
    </div>
  )
}

/** Stress pieno che trabocca nei Punti Ferita: scariche dalla barra dello Stress ai cuori. */
export function StressOverflow({ run, host, n }: { run: number; host: RefObject<HTMLElement | null>; n: number }) {
  const [geo, setGeo] = useState<{ w: number; h: number; from: { x: number; y: number }; to: { x: number; y: number }[] } | null>(null)
  useEffect(() => {
    if (!run || !host.current) { setGeo(null); return }
    const box = host.current.getBoundingClientRect()
    const stress = host.current.querySelector('.track-stress .pips')?.getBoundingClientRect()
    const hearts = [...host.current.querySelectorAll('.track-hp .pip')].map(p => p.getBoundingClientRect())
    if (!stress || !hearts.length) return
    const marked = host.current.querySelectorAll('.track-hp .pip.on').length
    const targets = hearts.slice(Math.max(0, marked - n), Math.max(marked, 1)).map(r => ({ x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 }))
    setGeo({ w: box.width, h: box.height, from: { x: stress.left - box.left + stress.width / 2, y: stress.top - box.top + stress.height / 2 }, to: targets })
  }, [run, host, n])
  if (!run || !geo) return null
  const bolt = (a: { x: number; y: number }, b: { x: number; y: number }, seed: number) => {
    const r = rng(`${run}-${seed}`)
    const steps = 7
    let d = `M${a.x.toFixed(1)},${a.y.toFixed(1)}`
    for (let i = 1; i < steps; i++) {
      const t = i / steps
      d += ` L${(a.x + (b.x - a.x) * t + (r() - 0.5) * 34).toFixed(1)},${(a.y + (b.y - a.y) * t + (r() - 0.5) * 10).toFixed(1)}`
    }
    return d + ` L${b.x.toFixed(1)},${b.y.toFixed(1)}`
  }
  return (
    <svg className="stress-overflow" key={run} viewBox={`0 0 ${geo.w} ${geo.h}`} width={geo.w} height={geo.h} aria-hidden="true">
      {geo.to.map((t, i) => (
        <g key={i} style={{ animationDelay: `${i * 0.18}s` }} className="so-bolt">
          <path d={bolt(geo.from, t, i)} className="so-glow" />
          <path d={bolt(geo.from, t, i)} className="so-core" pathLength={1} />
          <circle cx={t.x} cy={t.y} r="16" className="so-hit" />
        </g>
      ))}
    </svg>
  )
}

/** Effetto veloce per ogni mossa di riposo: incudine, boccale, cuore bendato, lanterna. */
export function RestMoveFx({ fx }: { fx: { id: string; key: number } | null }) {
  if (!fx) return null
  return createPortal(
    <div className={`rm-fx rm-${fx.id}`} key={fx.key} aria-hidden="true">
      <svg viewBox="0 0 120 120">
        {fx.id === 'armor' && (
          <>
            <g className="rm-anvil">
              <path d="M22 62 h62 c0 8 -10 12 -22 12 l4 12 h12 v8 h-48 v-8 h12 l4 -12 c-10 0 -18 -4 -24 -12z" fill="#6E6A7E" stroke="#2A2436" strokeWidth="2.5" strokeLinejoin="round" />
              <path d="M84 62 c10 0 18 -2 24 -6 c-6 8 -14 10 -24 12z" fill="#5A566A" stroke="#2A2436" strokeWidth="2.5" strokeLinejoin="round" />
              <rect x="22" y="58" width="62" height="6" rx="2" fill="#8F8AA3" />
            </g>
            <g className="rm-hammer">
              <rect x="62" y="42" width="44" height="7" rx="3.5" fill="#8A5A34" stroke="#2A2436" strokeWidth="2" />
              <rect x="48" y="33" width="17" height="25" rx="3" fill="#A9B4C2" stroke="#2A2436" strokeWidth="2.5" />
              <rect x="48" y="33" width="17" height="5" rx="2" fill="#C9D2DC" />
            </g>
            <g className="rm-sparks">
              {[[-1, -1], [1, -1.2], [-1.4, -0.4], [1.5, -0.5], [0.3, -1.6], [-0.4, -1.5]].map(([x, y], i) => (
                <circle key={i} cx="56" cy="58" r="2.2" fill="#FFD978" style={{ ['--sx' as string]: `${x * 26}px`, ['--sy' as string]: `${y * 22}px` }} />
              ))}
            </g>
          </>
        )}
        {fx.id === 'stress' && (
          <g className="rm-mug">
            <defs><clipPath id="rmMugIn"><rect x="34" y="34" width="40" height="56" rx="5" /></clipPath></defs>
            <rect x="34" y="34" width="40" height="56" rx="5" fill="#2A2436" />
            <g clipPath="url(#rmMugIn)">
              <rect className="rm-beer" x="30" y="40" width="48" height="56" fill="#E9A93A" />
              <g className="rm-bubbles">{[42, 52, 62, 48, 58].map((x, i) => <circle key={i} cx={x} cy={84 - i * 6} r="1.6" fill="#FFE29A" style={{ animationDelay: `${i * 0.12}s` }} />)}</g>
            </g>
            <path className="rm-foam" d="M32 40 q5 -9 11 -3 q5 -8 12 -2 q6 -8 12 -1 q6 -5 9 4 v4 h-44z" fill="#FFF6E2" />
            <rect x="34" y="34" width="40" height="56" rx="5" fill="none" stroke="#B9AE96" strokeWidth="3" />
            <path d="M74 46 h8 a8 8 0 0 1 8 8 v14 a8 8 0 0 1 -8 8 h-8" fill="none" stroke="#B9AE96" strokeWidth="4" />
            <line x1="44" y1="38" x2="44" y2="86" stroke="#FFFFFF" strokeOpacity=".18" strokeWidth="3" />
          </g>
        )}
        {fx.id === 'wounds' && (
          <g className="rm-heart">
            <path className="rm-heart-body" d="M60 98 C30 78 16 62 16 44 C16 30 27 20 40 20 C49 20 56 25 60 32 C64 25 71 20 80 20 C93 20 104 30 104 44 C104 62 90 78 60 98Z" fill="#C8473E" stroke="#7A2A2A" strokeWidth="2.5" />
            <path className="rm-crack" d="M60 32 L54 48 L64 56 L56 72 L62 84" fill="none" stroke="#2A1E30" strokeWidth="3.5" strokeLinejoin="round" />
            <g className="rm-bandage" transform="rotate(-24 60 56)">
              <rect x="22" y="48" width="76" height="16" rx="3" fill="#F1E6D0" stroke="#B9AE96" strokeWidth="1.5" />
              {[34, 46, 58, 70, 82].map(x => <line key={x} x1={x} y1="51" x2={x} y2="61" stroke="#D8CBB0" strokeWidth="1.5" />)}
            </g>
          </g>
        )}
        {fx.id === 'prepare' && (
          <g className="rm-lantern">
            <circle className="rm-lglow" cx="60" cy="66" r="44" fill="url(#rmLGlow)" />
            <defs><radialGradient id="rmLGlow"><stop offset="0" stopColor="#FFD978" stopOpacity=".75" /><stop offset="1" stopColor="#E9B949" stopOpacity="0" /></radialGradient></defs>
            <path d="M48 26 h24 M60 14 v12" stroke="#B9AE96" strokeWidth="3" strokeLinecap="round" />
            <path d="M60 14 a8 8 0 0 1 0 0" />
            <rect x="42" y="30" width="36" height="8" rx="3" fill="#6E5A3A" />
            <rect x="44" y="38" width="32" height="44" rx="4" fill="rgba(255,217,120,0.12)" stroke="#B9AE96" strokeWidth="3" />
            <path className="rm-lflame" d="M60 74 c-8 -4 -6 -14 0 -22 c6 8 8 18 0 22z" fill="#FFD35A" />
            <rect x="40" y="82" width="40" height="8" rx="3" fill="#6E5A3A" />
            <path className="rm-hope" d="M60 0 l8 10 l-8 10 l-8 -10z" fill="#E9B949" stroke="#FFE7A0" strokeWidth="1.5" transform="translate(0 0)" />
          </g>
        )}
      </svg>
    </div>,
    document.body,
  )
}

/**
 * Tiro Combinato risolto: i due eroi si fronteggiano, caricano e si scontrano.
 * Riuscito: colonna di luce, vortice nei loro due colori, stelle che salgono.
 * Fallito: il sigillo si spezza e cade a pezzi, il mondo perde colore, cenere che piove.
 */
export function TagTeamFx({ a, b, success, crit, total, difficulty, onDone }: {
  a: { name: string; accent?: string; portrait?: string }; b: { name: string; accent?: string; portrait?: string }
  success: boolean; crit?: boolean; total?: number; difficulty?: number | null; onDone: () => void
}) {
  const done = useRef(onDone); done.current = onDone
  const burst = useMemo(() => Array.from({ length: 54 }, (_, i) => {
    const ang = Math.random() * Math.PI * 2, dist = 140 + Math.random() * 300
    return { k: i, x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, s: 3 + Math.random() * 7, side: i % 2, d: Math.random() * 0.25 }
  }), [])
  const rain = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ k: i, x: Math.random() * 100, d: 1.9 + Math.random() * 2.2, s: 2 + Math.random() * 5, dur: 1.6 + Math.random() * 1.8, side: i % 2, sway: -30 + Math.random() * 60 })), [])
  const shards = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ k: i, x: -90 + Math.random() * 180, r: -200 + Math.random() * 400, s: 8 + Math.random() * 16, side: i % 2, d: Math.random() * 0.2 })), [])
  useEffect(() => { const t = setTimeout(() => done.current(), 6200); return () => clearTimeout(t) }, [])
  const ca = a.accent || '#E9B949', cb = b.accent || '#9A6BE0'
  const hero = (h: typeof a, side: 'l' | 'r', col: string) => (
    <div className={`ttx-hero ttx-${side}`} style={{ ['--c' as string]: col }}>
      <span className="ttx-trail" />
      <span className="ttx-face">{h.portrait ? <img src={h.portrait} alt="" /> : <b>{h.name.trim().charAt(0).toUpperCase()}</b>}<i className="ttx-charge" /></span>
      <span className="ttx-name">{h.name}</span>
    </div>
  )
  return createPortal(
    <div className={`ttx ${success ? 'win' : 'lose'} ${crit ? 'crit' : ''}`} style={{ ['--ca' as string]: ca, ['--cb' as string]: cb }} onClick={() => done.current()} aria-live="polite">
      <div className="ttx-bg" />
      <div className="ttx-speed" />
      {success && <><div className="ttx-rays" /><div className="ttx-pillar" /><div className="ttx-vortex" /></>}
      {!success && <><div className="ttx-gloom" /><div className="ttx-vignette" /></>}
      {hero(a, 'l', ca)}
      {hero(b, 'r', cb)}
      <div className="ttx-flash" />
      <div className="ttx-ring r1" /><div className="ttx-ring r2" /><div className="ttx-ring r3" />
      <div className="ttx-parts">
        {burst.map(p => <i key={p.k} style={{ ['--x' as string]: `${p.x}px`, ['--y' as string]: `${p.y}px`, width: p.s, height: p.s, background: p.side ? cb : ca, animationDelay: `${1.62 + p.d}s` }} />)}
      </div>
      <div className="ttx-rain">
        {rain.map(p => <i key={p.k} style={{ left: `${p.x}%`, width: p.s, height: p.s, animationDelay: `${p.d}s`, animationDuration: `${p.dur}s`, ['--sw' as string]: `${p.sway}px`, background: success ? (p.side ? cb : ca) : (p.side ? '#5A4A5E' : '#C8473E') }} />)}
      </div>
      <div className="ttx-sigil" aria-hidden="true">
        {success ? <><i className="s1" /><i className="s2" /><i className="s-core" /></> : (
          <>
            <span className="half hl"><i className="s1" /></span>
            <span className="half hr"><i className="s2" /></span>
            <svg className="ttx-crack" viewBox="0 0 100 100"><path d="M50 4 L44 30 L57 44 L41 60 L55 76 L48 96" /></svg>
            {shards.map(p => <b key={p.k} className="shard" style={{ ['--x' as string]: `${p.x}px`, ['--r' as string]: `${p.r}deg`, width: p.s, height: p.s, background: p.side ? cb : ca, animationDelay: `${2.55 + p.d}s` }} />)}
          </>
        )}
      </div>
      <div className="ttx-text">
        <p className="ttx-title">Tiro Combinato</p>
        <p className="ttx-verdict">{success ? (crit ? 'Successo critico!' : 'Riuscito!') : 'Fallito'}</p>
        {total != null && difficulty != null && <p className="ttx-num">{total} contro {difficulty}</p>}
        <p className="ttx-names">{a.name} e {b.name}</p>
      </div>
    </div>,
    document.body,
  )
}
