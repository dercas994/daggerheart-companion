import { useEffect, useMemo, useRef, useState } from 'react'

/**
 * La Tavoletta degli Spiriti: due archi di lettere, i numeri, SÌ, NO e ARRIVEDERCI.
 * Quando lo Spirito "parla", la planchette scivola da sola da un segno all'altro.
 */
const ROW1 = 'ABCDEFGHIJKLM'.split('')
const ROW2 = 'NOPQRSTUVWXYZ'.split('')
const NUMS = '1234567890'.split('')

type Pt = { x: number; y: number; a?: number }
function layout() {
  const pos: Record<string, Pt> = {}
  // lettere a distanza costante lungo l'arco (non ad angolo costante: agli estremi si ammucchierebbero),
  // ruotate come su una vera tavoletta
  const arc = (letters: string[], r: number, cy: number) => {
    const ry = r * 0.6, t0 = -Math.PI * 0.93, t1 = -Math.PI * 0.07, N = 400
    const pts = Array.from({ length: N + 1 }, (_, k) => { const t = t0 + (t1 - t0) * k / N; return { t, x: 200 + r * Math.cos(t), y: cy + ry * Math.sin(t) } })
    const cum = [0]; for (let k = 1; k <= N; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y))
    letters.forEach((l, i) => {
      const goal = cum[N] * i / (letters.length - 1)
      let k = 0; while (k < N && cum[k] < goal) k++
      const { t, x, y } = pts[k]
      const a = Math.atan2(ry * Math.cos(t), -r * Math.sin(t)) * 180 / Math.PI
      pos[l] = { x, y, a: Math.max(-40, Math.min(40, a * 0.7)) }
    })
  }
  arc(ROW1, 166, 202)
  arc(ROW2, 130, 236)
  NUMS.forEach((n, i) => { pos[n] = { x: 92 + i * 24, y: 252 } })
  pos.SI = { x: 52, y: 44 }
  pos.NO = { x: 348, y: 44 }
  pos.ADDIO = { x: 200, y: 284 }
  pos.REST = { x: 200, y: 212 }
  return pos
}

/** Gettoni del messaggio: parole speciali intere, altrimenti lettera per lettera. */
export function tokens(text: string): string[] {
  const t = text.trim().toUpperCase()
  if (['SI', 'SÌ', 'YES'].includes(t)) return ['SI']
  if (t === 'NO') return ['NO']
  if (['ADDIO', 'ARRIVEDERCI', 'GOODBYE'].includes(t)) return ['ADDIO']
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').split('').map(ch => (/[A-Z0-9]/.test(ch) ? ch : ch === ' ' ? 'REST' : '')).filter(Boolean)
}

export function SpiritBoard({ msg, timer, compact }: { msg?: { id: string; text: string } | null; timer?: number | null; compact?: boolean }) {
  const pos = useMemo(layout, [])
  const [at, setAt] = useState<string>('REST')
  const [spelled, setSpelled] = useState('')
  const [lit, setLit] = useState<string | null>(null)
  const last = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!msg || msg.id === last.current) return
    const first = last.current === undefined
    last.current = msg.id
    const seq = tokens(msg.text)
    if (first && Date.now() - Number(msg.id.split('-')[0] || 0) > 60_000) {
      // messaggio vecchio: lo mostro senza animazione
      setSpelled(seq.map(s => (s === 'REST' ? ' ' : s === 'SI' ? 'SÌ' : s === 'ADDIO' ? 'ARRIVEDERCI' : s)).join(''))
      return
    }
    setSpelled('')
    let i = 0
    const fast = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = () => {
      if (i >= seq.length) { setTimeout(() => { setAt('REST'); setLit(null) }, 900); return }
      const s = seq[i++]
      setAt(s); setLit(s === 'REST' ? null : s)
      setSpelled(x => x + (s === 'REST' ? ' ' : s === 'SI' ? 'SÌ' : s === 'ADDIO' ? 'ARRIVEDERCI' : s))
      timerRef = setTimeout(step, fast ? 120 : s === 'REST' ? 500 : 950)
    }
    let timerRef = setTimeout(step, 300)
    return () => clearTimeout(timerRef)
  }, [msg?.id])

  const p = pos[at] ?? pos.REST
  return (
    <div className={`tt-board ${compact ? 'compact' : ''}`}>
      <svg viewBox="0 0 400 306" className="tt-board-svg" role="img" aria-label={spelled ? `La tavoletta dice: ${spelled}` : 'Tavoletta degli Spiriti'}>
        <rect x="6" y="6" width="388" height="294" rx="26" className="tb-wood" />
        <rect x="16" y="16" width="368" height="274" rx="20" className="tb-inlay" />
        <text x={pos.SI.x} y={pos.SI.y} className={`tb-word ${lit === 'SI' ? 'lit' : ''}`}>SÌ</text>
        <text x={pos.NO.x} y={pos.NO.y} className={`tb-word ${lit === 'NO' ? 'lit' : ''}`}>NO</text>
        <g className="tb-sun"><circle cx="200" cy="34" r="12" /><path d="M200 14v-6M214 20l4-4M186 20l-4-4M220 34h6M174 34h-6" /></g>
        {[...ROW1, ...ROW2].map(l => <text key={l} x={pos[l].x} y={pos[l].y} transform={pos[l].a ? `rotate(${pos[l].a.toFixed(1)} ${pos[l].x.toFixed(1)} ${pos[l].y.toFixed(1)})` : undefined} className={`tb-letter ${lit === l ? 'lit' : ''}`}>{l}</text>)}
        {NUMS.map(n => <text key={n} x={pos[n].x} y={pos[n].y} className={`tb-num ${lit === n ? 'lit' : ''} ${timer != null && String(timer) === n ? 'timer' : ''}`}>{n}</text>)}
        <text x={pos.ADDIO.x} y={pos.ADDIO.y} className={`tb-word small ${lit === 'ADDIO' ? 'lit' : ''}`}>ARRIVEDERCI</text>
        <g className="tb-planchette" style={{ transform: `translate(${p.x}px, ${p.y + 5}px)` }}>
          <path d="M0 -34 C16 -22 22 -4 18 10 C15 18 8 20 0 20 C-8 20 -15 18 -18 10 C-22 -4 -16 -22 0 -34Z" />
          <circle cx="0" cy="-10" r="10" className="tb-lens" />
        </g>
      </svg>
      <p className="tt-spelled" aria-live="polite">{spelled || ' '}</p>
      {timer != null && <p className="tt-timer">Lo Spirito conta: <b key={timer}>{timer}</b></p>}
    </div>
  )
}
