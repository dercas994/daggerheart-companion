import { useEffect, useRef, useState } from 'react'

/** Il tocco che fa scappare il fantasma non deve "cadere" su quello che c'era sotto. */
function swallowClick() {
  const stop = (e: Event) => { e.stopPropagation(); e.preventDefault() }
  window.addEventListener('click', stop, true)
  setTimeout(() => window.removeEventListener('click', stop, true), 700)
}

/** Easter egg: tra mezzanotte e l'una, accanto al saluto fluttua un fantasmino che scappa se provi a prenderlo. */
export function MidnightGhost() {
  const [hour, setHour] = useState(() => new Date().getHours())
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [flees, setFlees] = useState(0)
  const [scared, setScared] = useState(false)
  const [side, setSide] = useState<'' | 'l' | 'r'>('')
  const [gone, setGone] = useState(() => { try { return sessionStorage.getItem('gc:ghost') === 'gone' } catch { return false } })
  const ref = useRef<HTMLSpanElement>(null)
  const lock = useRef(0)

  useEffect(() => { const i = setInterval(() => setHour(new Date().getHours()), 30_000); return () => clearInterval(i) }, [])
  if (hour !== 0 || gone) return null

  function flee() {
    const now = Date.now()
    if (now - lock.current < 380 || flees >= 6) return
    lock.current = now
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const homeX = r.left - pos.x, homeY = r.top - pos.y
    const W = window.innerWidth, H = window.innerHeight
    let tx = 0, ty = 0
    for (let i = 0; i < 8; i++) {
      tx = 12 + Math.random() * (W - r.width - 24)
      ty = 70 + Math.random() * Math.max(80, Math.min(H * 0.55, 460) - 70)
      if (Math.hypot(tx - r.left, ty - r.top) > 120) break
    }
    setScared(true); setTimeout(() => setScared(false), 500)
    const n = flees + 1
    setFlees(n)
    setPos({ x: tx - homeX, y: ty - homeY })
    if (n >= 6) setSide(tx < 110 ? 'l' : tx > W - 160 ? 'r' : '')
    if (n >= 6) setTimeout(() => { setGone(true); try { sessionStorage.setItem('gc:ghost', 'gone') } catch { /* ignore */ } }, 2600)
  }

  return (
    <span ref={ref} className={`mn-ghost ${scared ? 'scared' : ''} ${flees >= 6 ? 'bye' : ''}`}
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      onPointerEnter={e => { if (e.pointerType === 'mouse') flee() }} onPointerDown={e => { e.preventDefault(); swallowClick(); flee() }}
      role="img" aria-label="Un fantasmino di mezzanotte">
      <span className="mn-float">
        <svg viewBox="0 0 64 72" width="44" height="50" aria-hidden="true">
          <defs>
            <radialGradient id="mn-g" cx=".4" cy=".3" r=".8"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#D9D4F2" /></radialGradient>
          </defs>
          <path d="M32 3C16 3 6 15 6 31v34c0 2 2 3 4 1.6l5-4 5 4.4c1.2 1 2.8 1 4 0l4-4 4 4c1.2 1 2.8 1 4 0l4-4 4 4c1.2 1 2.8 1 4 0l5-4.4 5 4c2 1.4 4 .4 4-1.6V31C58 15 48 3 32 3z" fill="url(#mn-g)" />
          {scared || flees >= 6 ? (
            <>
              <ellipse cx="23" cy="29" rx="5" ry="6.5" fill="#1E1B33" /><ellipse cx="41" cy="29" rx="5" ry="6.5" fill="#1E1B33" />
              <circle cx="24.5" cy="27" r="1.6" fill="#fff" /><circle cx="42.5" cy="27" r="1.6" fill="#fff" />
              <ellipse cx="32" cy="44" rx="4" ry="5.5" fill="#1E1B33" />
            </>
          ) : (
            <>
              <ellipse cx="23" cy="30" rx="4" ry="5" fill="#1E1B33" /><ellipse cx="41" cy="30" rx="4" ry="5" fill="#1E1B33" />
              <circle cx="24.3" cy="28.3" r="1.3" fill="#fff" /><circle cx="42.3" cy="28.3" r="1.3" fill="#fff" />
              <path d="M27 40q5 5 10 0" stroke="#1E1B33" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            </>
          )}
          <ellipse cx="16" cy="38" rx="4" ry="2.4" fill="#F7A7C0" opacity=".7" /><ellipse cx="48" cy="38" rx="4" ry="2.4" fill="#F7A7C0" opacity=".7" />
        </svg>
      </span>
      {flees >= 6 && <span className={`mn-bubble ${side}`}>Buuh! Ok, mi arrendo…</span>}
    </span>
  )
}
