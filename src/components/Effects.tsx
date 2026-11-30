import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'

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
