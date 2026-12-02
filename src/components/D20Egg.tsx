import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/*
 * Easter egg del logo: il d20 si carica, esplode in schegge, le schegge si
 * ricompongono in un vero icosaedro 3D che rotola, rimbalza e si ferma sul 20
 * (raramente sull'1). Poi festa e il dado torna a essere il logo.
 */

type V = [number, number, number]
type M = number[]
const PHI = (1 + Math.sqrt(5)) / 2
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const nrm = (a: V): V => mul(a, 1 / Math.hypot(a[0], a[1], a[2]))
const mv = (m: M, v: V): V => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]
function mm(a: M, b: M): M {
  const r = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j]
  return r
}
function rot(ax: V, th: number): M {
  const [x, y, z] = ax, c = Math.cos(th), s = Math.sin(th), t = 1 - c
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]
}
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInOut = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
const easeBack = (t: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) }
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
function rgb(hex: string): V { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }

/* Facce del logo (coordinate del viewBox 1024): servono per le schegge e per colorare il dado come il logo. */
const LOGO_FACES: { p: number[]; c: string }[] = [
  { p: [771.8, 380, 771.8, 680, 654.5, 638], c: '#D2861D' },
  { p: [771.8, 680, 512, 830, 654.5, 638], c: '#C7A025' },
  { p: [512, 830, 369.5, 638, 654.5, 638], c: '#61A03E' },
  { p: [512, 830, 252.2, 680, 369.5, 638], c: '#2C948A' },
  { p: [252.2, 680, 252.2, 380, 369.5, 638], c: '#4282CC' },
  { p: [252.2, 380, 512, 380, 369.5, 638], c: '#5D60D5' },
  { p: [252.2, 380, 512, 230, 512, 380], c: '#8D71E3' },
  { p: [512, 230, 771.8, 380, 512, 380], c: '#B85EC6' },
  { p: [771.8, 380, 654.5, 638, 512, 380], c: '#DE5C44' },
  { p: [512, 380, 654.5, 638, 369.5, 638], c: '#1E2138' },
]
const LOGO_CX = 512, LOGO_CY = 530
const GOLD = ['#FFE7A8', '#F7C95C', '#FFF4DC', '#F0A63C']
const RAINBOW = ['#F0A63C', '#E3B933', '#7FC25A', '#36B3A8', '#5F9ADF', '#7C5CE0', '#B957C9', '#E8705A', '#FFE7A8']
const GREY = ['#8B8794', '#5C5866', '#A33A3A', '#6E2A2A']

interface Face { v: [number, number, number]; c: V; n: V; up: V; num: number; color: V }

function buildDie() {
  const VERTS: V[] = []
  for (const a of [-1, 1]) for (const b of [-1, 1]) VERTS.push([0, a, b * PHI], [a, b * PHI, 0], [a * PHI, 0, b])
  const edge = (p: V, q: V) => Math.abs(Math.hypot(...sub(p, q)) - 2) < 1e-6
  const faces: Face[] = []
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    if (!edge(VERTS[i], VERTS[j]) || !edge(VERTS[j], VERTS[k]) || !edge(VERTS[i], VERTS[k])) continue
    const c = mul(add(add(VERTS[i], VERTS[j]), VERTS[k]), 1 / 3)
    const n0 = cross(sub(VERTS[j], VERTS[i]), sub(VERTS[k], VERTS[i]))
    const v: [number, number, number] = dot(n0, c) < 0 ? [i, k, j] : [i, j, k]
    faces.push({ v, c, n: nrm(c), up: nrm(sub(VERTS[v[0]], c)), num: 0, color: [0, 0, 0] })
  }
  // numerazione da dado vero: le facce opposte sommano 21
  const order = [...faces].sort((a, b) => (a.c[2] - b.c[2]) || Math.atan2(a.c[1], a.c[0]) - Math.atan2(b.c[1], b.c[0]))
  let n = 1
  for (const f of order) {
    if (f.num) continue
    const o = faces.find(g => dot(g.n, f.n) < -0.999)!
    f.num = n; o.num = 21 - n; n++
  }
  return { VERTS, faces }
}

/** Matrice che porta la faccia con quel numero davanti a chi guarda, con un vertice in alto (come nel logo). */
function poseFor(f: Face): M {
  const x = cross(f.up, f.n)
  return [x[0], x[1], x[2], f.up[0], f.up[1], f.up[2], f.n[0], f.n[1], f.n[2]]
}

/* --- suoni sintetizzati, niente file --- */
function makeAudio() {
  let ac: AudioContext | null = null
  try { const C = window.AudioContext ?? (window as any).webkitAudioContext; ac = C ? new C() : null } catch { ac = null }
  const out = ac ? ac.createGain() : null
  if (ac && out) { out.gain.value = 0.9; out.connect(ac.destination) }
  function noise(dur: number) {
    const b = ac!.createBuffer(1, Math.ceil(ac!.sampleRate * dur), ac!.sampleRate)
    const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const s = ac!.createBufferSource(); s.buffer = b; return s
  }
  function tone(freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine', to?: number) {
    const o = ac!.createOscillator(), g = ac!.createGain()
    o.type = type; o.frequency.setValueAtTime(freq, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur)
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g); g.connect(out!); o.start(at); o.stop(at + dur + 0.05)
  }
  return {
    whoosh() {
      if (!ac) return; const t = ac.currentTime, s = noise(0.7), f = ac.createBiquadFilter(), g = ac.createGain()
      f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.55)
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7)
      s.connect(f); f.connect(g); g.connect(out!); s.start(t)
      tone(180, t, 0.35, 0.12, 'sine', 60)
    },
    clack(v: number) {
      if (!ac) return; const t = ac.currentTime, s = noise(0.06), f = ac.createBiquadFilter(), g = ac.createGain()
      f.type = 'bandpass'; f.frequency.value = rnd(1800, 3200); f.Q.value = 2.5
      g.gain.setValueAtTime(0.35 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
      s.connect(f); f.connect(g); g.connect(out!); s.start(t)
      tone(rnd(140, 200), t, 0.08, 0.15 * v, 'triangle', 90)
    },
    chime() {
      if (!ac) return; const t = ac.currentTime
      tone(90, t, 0.5, 0.3, 'sine', 40)
      ;[523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
        tone(f, t + 0.05 + i * 0.065, 1.8, 0.06, 'triangle'); tone(f * 2, t + 0.05 + i * 0.065, 1.2, 0.02, 'sine')
      })
      ;[1046.5, 1318.5, 1568].forEach(f => tone(f, t + 0.6, 2.4, 0.035, 'sine'))
    },
    sad() {
      if (!ac) return; const t = ac.currentTime
      ;[[392, 370], [370, 349], [349, 330]].forEach(([a, b], i) => tone(a, t + i * 0.42, 0.4, 0.07, 'sawtooth', b))
      tone(330, t + 1.26, 1.3, 0.07, 'sawtooth', 220)
      tone(70, t, 0.6, 0.25, 'sine', 35)
    },
    close() { setTimeout(() => ac?.close().catch(() => {}), 3000) },
  }
}

const CHEERS = [
  'Gli dèi del dado ti sorridono.',
  'Il master trema dietro lo schermo.',
  'Il bardo scriverà una canzone su questo tiro.',
  'Speranza alle stelle, Paura a zero.',
  'Stasera la fortuna gioca dalla tua parte.',
]
const JEERS = [
  'Il dado ha parlato: stasera vince il master.',
  'Succede anche ai migliori eroi. Riprova, se hai coraggio.',
]

interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; kind: 'spark' | 'star' | 'ember' | 'dust'; g: number; drag: number }
interface Ring { x: number; y: number; t0: number; dur: number; r: number; color: string; w: number }

export function D20Egg({ logo, onDone }: { logo: HTMLElement; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [stage, setStage] = useState<'' | 'crit' | 'out'>('')
  const [result] = useState(() => {
    let first = false
    try { first = !localStorage.getItem('gc:d20'); localStorage.setItem('gc:d20', '1') } catch { /* ignore */ }
    return first || Math.random() >= 0.05 ? 20 : 1
  })
  const [line] = useState(() => { const l = result === 20 ? CHEERS : JEERS; return l[Math.floor(Math.random() * l.length)] })
  const skip = useRef<() => void>(() => {})

  useEffect(() => {
    const cv = canvas.current!
    const ctx = cv.getContext('2d')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let W = 0, H = 0
    const size = () => { W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr }
    size(); window.addEventListener('resize', size)
    const font = getComputedStyle(document.documentElement).getPropertyValue('--f-display').trim() || 'Georgia, serif'
    const crit = result === 20
    const sfx = makeAudio()
    const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p) } catch { /* ignore */ } }

    /* geometria e colori */
    const { VERTS, faces } = buildDie()
    const f20 = faces.find(f => f.num === 20)!
    const P20 = poseFor(f20)
    const target = faces.find(f => f.num === result)!
    const PF = poseFor(target)
    const used = new Set<number>()
    faces.forEach(f => {
      const rn = mv(P20, f.n)
      if (f === f20) { f.color = rgb('#1E2138'); return }
      if (rn[2] > 0.05) {
        const rc = mv(P20, f.c), a = Math.atan2(rc[1], rc[0])
        let best = -1, bd = 9
        LOGO_FACES.slice(0, 9).forEach((lf, i) => {
          if (used.has(i)) return
          const lx = (lf.p[0] + lf.p[2] + lf.p[4]) / 3 - LOGO_CX, ly = LOGO_CY - (lf.p[1] + lf.p[3] + lf.p[5]) / 3
          const d = Math.abs(Math.atan2(Math.sin(a - Math.atan2(ly, lx)), Math.cos(a - Math.atan2(ly, lx))))
          if (d < bd) { bd = d; best = i }
        })
        used.add(best); f.color = rgb(LOGO_FACES[best].c)
      } else f.color = rgb(LOGO_FACES[(f.num * 7) % 9].c)
    })
    faces.find(f => f.num === 1)!.color = rgb('#3A1820')
    // metà larghezza della sagoma vista di fronte, per tornare nel logo alla stessa misura
    const halfW = Math.max(...VERTS.map(v => Math.abs(mv(P20, v)[0])))

    /* tempi (ms) */
    const T_SHATTER = reduce ? 0 : 560, T_FORM = reduce ? 0 : 1060, T_FALL = 1850, T_LAND = reduce ? 200 : T_FORM + T_FALL + 200
    let T_EXIT = T_LAND + (reduce ? 2600 : 3400)
    const EXIT = 800
    const BOUNCES: [number, number, number][] = [[0.38, 0.62, 0.3], [0.62, 0.78, 0.1], [0.78, 0.88, 0.03]]
    const IMPACTS = [0.38, 0.62, 0.78, 0.88]

    const lr = logo.getBoundingClientRect()
    const logoX = lr.left + lr.width * (LOGO_CX / 1024), logoY = lr.top + lr.height * (LOGO_CY / 1024)
    const axis0 = nrm([rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)])
    const spin = rnd(8, 10) * Math.PI
    const side = Math.random() < 0.5 ? -1 : 1

    /* schegge del logo */
    const shards = LOGO_FACES.map(lf => {
      const pts: [number, number][] = []
      for (let i = 0; i < 6; i += 2) pts.push([lr.left + lf.p[i] / 1024 * lr.width, lr.top + lf.p[i + 1] / 1024 * lr.height])
      const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3
      const dx = cx - logoX, dy = cy - logoY, d = Math.hypot(dx, dy) || 1
      const sp = rnd(0.55, 1.05)
      return { pts: pts.map(([x, y]) => [x - cx, y - cy] as [number, number]), cx, cy, vx: dx / d * sp + rnd(-0.15, 0.15), vy: dy / d * sp + rnd(-0.35, 0.05), vr: rnd(-0.012, 0.012), color: lf.c, ex: 0, ey: 0, er: 0 }
    })

    const parts: P[] = []
    const rings: Ring[] = []
    let flash = 0, flashColor = '255,248,230', shake = 0
    const emit = (x: number, y: number, n: number, colors: string[], speed: number, kind: P['kind'] = 'spark', o: Partial<P> = {}) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = speed * (0.25 + Math.pow(Math.random(), 0.6) * 0.75)
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: rnd(700, 1700), size: rnd(1, 2.6), color: colors[(Math.random() * colors.length) | 0], kind, g: 0.0009, drag: 0.985, ...o })
      }
    }

    // stato del dado
    const geom = (t: number) => {
      const s0 = Math.min(W * 0.26, H * 0.2) / 1.902
      const restX = W / 2, restY = H * 0.4
      const topY = Math.max(H * 0.14, s0 * 2.1 + 14)
      if (reduce) return { x: restX, y: restY, s: s0, m: PF, appear: clamp(t / 300), h: 0 }
      const p = clamp((t - T_FORM) / T_FALL)
      let h = 0
      if (p < 0.38) h = 1 - Math.pow(p / 0.38, 2)
      else for (const [a, b, pk] of BOUNCES) if (p >= a && p < b) { const q = (p - a) / (b - a); h = pk * 4 * q * (1 - q) }
      const x = restX + side * W * 0.16 * Math.pow(1 - p, 1.6)
      const y = lerp(restY, topY, h)
      const th = spin * Math.pow(1 - clamp((t - T_FORM) / (T_LAND - T_FORM)), 2.6)
      const ax = nrm(add(axis0, [Math.sin(t / 700) * 0.4, Math.cos(t / 900) * 0.4, 0]))
      return { x, y, s: s0, m: mm(PF, rot(ax, th)), appear: easeBack(clamp((t - T_FORM) / 420)), h }
    }

    const start = performance.now()
    let last = start, raf = 0, impact = 0, fired = { shatter: false, land: false, exit: false, form: false }
    let lastG = geom(0)
    let done = false
    // crepa dell'uno: zigzag dentro la sagoma, con un ramo
    const crack: [number, number][] = [], branch: [number, number][] = []
    for (let i = 0; i <= 8; i++) crack.push([0.55 + rnd(-0.15, 0.15) + (i % 2 ? 0.1 : -0.1) - i * 0.04, -1.25 + i * 0.31])
    branch.push(crack[4]); for (let i = 1; i <= 3; i++) branch.push([crack[4][0] + i * 0.26, crack[4][1] + i * 0.12 + rnd(-0.08, 0.08)])
    skip.current = () => {
      const t = performance.now() - start
      if (t > T_LAND + 300 && t < T_EXIT) T_EXIT = t
    }

    logo.classList.add(reduce ? 'egg-hidden' : 'egg-charge')
    if (!reduce) for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, r = rnd(60, 140)
      parts.push({ x: logoX + Math.cos(a) * r, y: logoY + Math.sin(a) * r, vx: -Math.cos(a) * r / 520, vy: -Math.sin(a) * r / 520, life: rnd(-200, 0), max: 520, size: rnd(1, 2), color: RAINBOW[(Math.random() * 9) | 0], kind: 'spark', g: 0, drag: 1 })
    }

    function drawDie(g: ReturnType<typeof geom>, t: number, scaleMul: number, alpha: number, after: boolean) {
      const s = g.s * g.appear * scaleMul
      if (s <= 0.5 || alpha <= 0) return
      const F = 9
      const pj = (p: V): [number, number] => { const k = F / (F - p[2]); return [g.x + p[0] * k * s, g.y - p[1] * k * s] }
      const L = nrm([-0.5, 0.75, 0.85]), Hh = nrm(add(L, [0, 0, 1]))
      ctx.save()
      ctx.globalAlpha = alpha
      if (after && !crit) ctx.filter = 'grayscale(0.65) brightness(0.8)'
      const rv = VERTS.map(v => mv(g.m, v))
      for (const f of faces) {
        const rn = mv(g.m, f.n), rc = mv(g.m, f.c)
        if (dot(rn, sub([0, 0, F], rc)) <= 0) continue
        const pts = f.v.map(i => pj(rv[i]))
        const lam = 0.42 + 0.58 * Math.max(0, dot(rn, L)), spec = Math.pow(Math.max(0, dot(rn, Hh)), 28) * 0.55
        const [r, gg, b] = f.color
        const glowFace = after && crit && f.num === 20
        ctx.beginPath(); ctx.moveTo(...pts[0]); ctx.lineTo(...pts[1]); ctx.lineTo(...pts[2]); ctx.closePath()
        ctx.fillStyle = `rgb(${lerp(r * lam, 255, spec) | 0},${lerp(gg * lam, 255, spec) | 0},${lerp(b * lam, 255, spec) | 0})`
        ctx.fill()
        ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.4, s * 0.045)
        ctx.strokeStyle = 'rgba(255,244,220,0.9)'; ctx.stroke()
        // numero appoggiato sulla faccia
        const ru = mv(g.m, f.up), reu = cross(ru, rn)
        const P0 = pj(rc), A = pj(add(rc, mul(reu, 0.01))), B = pj(add(rc, mul(ru, -0.01)))
        const facing = clamp(rn[2] * 1.6)
        ctx.setTransform(dpr * (A[0] - P0[0]), dpr * (A[1] - P0[1]), dpr * (B[0] - P0[0]), dpr * (B[1] - P0[1]), dpr * (P0[0] + shx), dpr * (P0[1] + shy))
        ctx.font = `700 ${f.num >= 10 ? 50 : 56}px ${font}`
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        const label = f.num === 6 || f.num === 9 ? f.num + '.' : String(f.num)
        if (glowFace) {
          const pulse = 0.6 + 0.4 * Math.sin((t - T_LAND) / 220)
          ctx.shadowColor = 'rgba(255,214,120,1)'; ctx.shadowBlur = 30 * pulse * (s / 60)
          ctx.fillStyle = '#FFE39A'
        } else if (f.num === 20 || f.num === 1) ctx.fillStyle = f.num === 20 ? '#F7D98B' : '#E06A5A'
        else ctx.fillStyle = `rgba(255,248,232,${0.35 + 0.6 * facing})`
        ctx.globalAlpha = alpha * (0.25 + 0.75 * facing)
        ctx.fillText(label, 0, 4)
        ctx.shadowBlur = 0; ctx.globalAlpha = alpha
        ctx.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr)
      }
      ctx.filter = 'none'
      if (after && !crit) {
        const k = clamp((t - T_LAND) / 260)
        const path = (pts: [number, number][], upto: number) => {
          ctx.beginPath()
          pts.slice(0, Math.max(2, Math.ceil(pts.length * upto))).forEach(([x, y], i) => { const px = g.x + x * s, py = g.y + y * s; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py) })
        }
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        for (const [pts, kk] of [[crack, k], [branch, clamp(k * 2 - 1)]] as [[number, number][], number][]) {
          if (kk <= 0) continue
          path(pts, kk); ctx.strokeStyle = 'rgba(8,6,10,0.95)'; ctx.lineWidth = Math.max(2.5, s * 0.07); ctx.stroke()
          ctx.save(); ctx.translate(1, 1); path(pts, kk); ctx.strokeStyle = 'rgba(255,120,100,0.35)'; ctx.lineWidth = Math.max(1, s * 0.02); ctx.stroke(); ctx.restore()
        }
      }
      ctx.restore()
    }

    function orbit(g: ReturnType<typeof geom>, t: number, k: number, front: boolean, scaleMul: number) {
      if (k <= 0) return
      const s = g.s * scaleMul
      const rx = s * 1.902 * 2.05 * (0.6 + 0.4 * k), ry = rx * 0.28
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(-16 * Math.PI / 180)
      ctx.beginPath()
      if (front) ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI); else ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2)
      const gr = ctx.createLinearGradient(-rx, 0, rx, 0)
      gr.addColorStop(0, 'rgba(247,217,139,0.25)'); gr.addColorStop(0.5, 'rgba(255,235,192,0.95)'); gr.addColorStop(1, 'rgba(247,217,139,0.25)')
      ctx.strokeStyle = gr; ctx.globalAlpha = k; ctx.lineWidth = Math.max(1.5, s * 0.06); ctx.stroke()
      const a = ((t - T_LAND) / 1400) * Math.PI * 2
      const sy = Math.sin(a)
      if ((sy > 0) === front) {
        const x = Math.cos(a) * rx, y = sy * ry
        const sg = ctx.createRadialGradient(x, y, 0, x, y, s * 0.35)
        sg.addColorStop(0, 'rgba(255,255,255,1)'); sg.addColorStop(0.35, 'rgba(255,241,201,0.9)'); sg.addColorStop(1, 'rgba(255,210,122,0)')
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, s * 0.35, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
    }

    let shx = 0, shy = 0
    function frame(now: number) {
      const t = now - start, dt = Math.min(48, now - last); last = now
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)

      /* eventi */
      if (!fired.shatter && t >= T_SHATTER) {
        fired.shatter = true
        logo.classList.remove('egg-charge'); logo.classList.add('egg-hidden')
        if (!reduce) {
          flash = 0.7; shake = 7
          rings.push({ x: logoX, y: logoY, t0: t, dur: 700, r: Math.max(W, H) * 0.5, color: '255,236,190', w: 5 })
          emit(logoX, logoY, 90, RAINBOW, 0.9)
          emit(logoX, logoY, 30, GOLD, 0.5, 'star', { max: 1400 })
          sfx.whoosh(); buzz(18)
        }
      }
      const g = geom(t)
      if (!reduce && t > T_FORM && t < T_LAND) {
        const p = (t - T_FORM) / T_FALL
        while (impact < IMPACTS.length && p >= IMPACTS[impact]) {
          const v = [1, 0.55, 0.3, 0.15][impact]
          shake = Math.max(shake, 9 * v); sfx.clack(v); buzz(Math.round(25 * v))
          emit(g.x, g.y + g.s * 1.6, Math.round(26 * v), ['#C9C2E8', '#FFF4DC', '#9C93C9'], 0.35 * v + 0.1, 'dust', { g: 0.0006, max: 650 })
          rings.push({ x: g.x, y: g.y + g.s * 1.55, t0: t, dur: 450, r: g.s * 3.4 * v + 20, color: '220,210,255', w: 2 })
          impact++
        }
      }
      if (!fired.land && t >= T_LAND) {
        fired.land = true
        setStage('crit')
        if (crit) {
          flash = reduce ? 0.25 : 0.9; shake = reduce ? 0 : 12
          if (!reduce) {
            emit(g.x, g.y, 160, RAINBOW, 1.25, 'spark', { max: 1900 })
            emit(g.x, g.y, 80, GOLD, 0.8, 'star', { max: 2200, g: 0.0002 })
            rings.push({ x: g.x, y: g.y, t0: t, dur: 900, r: Math.max(W, H) * 0.75, color: '255,226,150', w: 8 })
            rings.push({ x: g.x, y: g.y, t0: t + 140, dur: 1100, r: Math.max(W, H) * 0.55, color: '185,166,255', w: 4 })
          }
          sfx.chime(); buzz([40, 60, 120])
        } else {
          flash = reduce ? 0.15 : 0.45; flashColor = '200,40,40'; shake = reduce ? 0 : 18
          if (!reduce) emit(g.x, g.y, 70, GREY, 0.6, 'dust', { g: 0.0012, max: 1400 })
          sfx.sad(); buzz([120, 80, 200])
        }
      }
      if (!fired.exit && t >= T_EXIT) { fired.exit = true; setStage('out') }

      shake *= Math.pow(0.88, dt / 16)
      shx = (Math.random() - 0.5) * shake; shy = (Math.random() - 0.5) * shake
      ctx.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr)

      /* uscita: il dado torna nel logo */
      const ex = clamp((t - T_EXIT) / EXIT), ee = easeInOut(ex)
      const gEnd = { ...g }
      let scaleMul = 1
      if (t >= T_LAND) {
        // dopo l'atterraggio galleggia appena
        const fl = Math.sin((t - T_LAND) / 600) * (reduce ? 0 : g.s * 0.06)
        gEnd.y = g.y + fl
        gEnd.m = mm(PF, rot([0, 1, 0], reduce ? 0 : Math.sin((t - T_LAND) / 900) * 0.12))
        const pop = t - T_LAND < 450 && !reduce ? 1 + 0.14 * Math.sin((t - T_LAND) / 450 * Math.PI) : 1
        scaleMul = pop
        if (ex > 0) {
          const endS = (lr.width * 0.2537) / halfW
          gEnd.x = lerp(g.x, logoX, ee); gEnd.y = lerp(gEnd.y, logoY, ee)
          scaleMul = lerp(1, endS / g.s, ee)
          gEnd.m = mm(PF, rot([0, 1, 0], (1 - ee) * Math.sin((t - T_LAND) / 900) * 0.12))
        }
      }
      lastG = gEnd

      /* velo scuro */
      const dim = (reduce ? clamp(t / 250) : clamp(t / 500)) * (1 - ee)
      const vg = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.75)
      vg.addColorStop(0, `rgba(14,12,30,${0.7 * dim})`); vg.addColorStop(1, `rgba(3,3,9,${0.9 * dim})`)
      ctx.fillStyle = vg; ctx.fillRect(-20, -20, W + 40, H + 40)

      /* raggi e alone dietro al dado */
      const after = t >= T_LAND
      const ck = after ? clamp((t - T_LAND) / 600) * (1 - ee) : 0
      if (crit && ck > 0) {
        ctx.save(); ctx.translate(gEnd.x, gEnd.y); ctx.globalCompositeOperation = 'lighter'
        const Lr = Math.max(W, H) * 0.9, n = 18, base = reduce ? 0 : (t - T_LAND) / 9000
        for (let i = 0; i < n; i++) {
          const a = base * Math.PI * 2 + i / n * Math.PI * 2, w = [0.09, 0.04, 0.065][i % 3]
          const gr = ctx.createRadialGradient(0, 0, g.s * 0.8, 0, 0, Lr)
          const col = i % 3 === 0 ? '185,166,255' : '255,226,150'
          gr.addColorStop(0, `rgba(${col},${0.26 * ck})`); gr.addColorStop(0.55, `rgba(${col},${0.08 * ck})`); gr.addColorStop(1, `rgba(${col},0)`)
          ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Lr, a - w, a + w); ctx.closePath(); ctx.fill()
        }
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, g.s * 4.2)
        halo.addColorStop(0, `rgba(255,236,180,${0.55 * ck})`); halo.addColorStop(0.4, `rgba(185,140,255,${0.18 * ck})`); halo.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, g.s * 4.2, 0, Math.PI * 2); ctx.fill()
        ctx.restore()
      } else if (!crit && ck > 0) {
        ctx.save(); ctx.translate(gEnd.x, gEnd.y)
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, g.s * 3.5)
        halo.addColorStop(0, `rgba(160,30,30,${0.35 * ck})`); halo.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, g.s * 3.5, 0, Math.PI * 2); ctx.fill(); ctx.restore()
      }
      // ombra sul "tavolo"
      if (!reduce && t > T_FORM && ex < 1) {
        const restY = H * 0.4 + g.s * 1.75
        const k = (1 - g.h * 0.7) * g.appear * (1 - ee)
        ctx.save(); ctx.fillStyle = `rgba(0,0,0,${0.45 * k})`; ctx.beginPath()
        ctx.ellipse(gEnd.x, restY, g.s * 1.5 * (1 - g.h * 0.4), g.s * 0.28, 0, 0, Math.PI * 2); ctx.filter = 'blur(6px)'; ctx.fill(); ctx.restore()
      }

      /* schegge */
      if (!reduce && t >= T_SHATTER && t < T_FORM + 480) {
        const te = Math.min(t, T_FORM) - T_SHATTER
        const k = 0.0042
        const pr = clamp((t - T_FORM) / 480), pe = easeInOut(pr)
        for (const sh of shards) {
          const ox = sh.cx + sh.vx * (1 - Math.exp(-k * te)) / k, oy = sh.cy + sh.vy * (1 - Math.exp(-k * te)) / k
          const rr = sh.vr * te * 4
          const dx = g.x - ox, dy = g.y - oy
          const x = ox + dx * pe - dy * Math.sin(pe * Math.PI) * 0.35, y = oy + dy * pe + dx * Math.sin(pe * Math.PI) * 0.35
          const sc = 1 - pe
          ctx.save(); ctx.translate(x, y); ctx.rotate(rr + pe * 6); ctx.scale(sc, sc)
          ctx.beginPath(); ctx.moveTo(...sh.pts[0]); ctx.lineTo(...sh.pts[1]); ctx.lineTo(...sh.pts[2]); ctx.closePath()
          ctx.fillStyle = sh.color; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,244,220,0.9)'; ctx.stroke()
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - te / 500)})`; ctx.fill()
          ctx.restore()
          if (Math.random() < 0.35) parts.push({ x, y, vx: rnd(-0.03, 0.03), vy: rnd(-0.03, 0.03), life: 0, max: 420, size: rnd(0.8, 1.8), color: sh.color, kind: 'spark', g: 0, drag: 0.96 })
        }
      }

      /* dado */
      const ok = after ? clamp((t - T_LAND) / 500) * (1 - Math.pow(ee, 0.6)) : 0
      if (crit) orbit(gEnd, t, ok, false, scaleMul)
      if (t >= T_FORM) drawDie(gEnd, t, scaleMul, ex > 0.85 ? 1 - (ex - 0.85) / 0.15 : 1, after)
      if (crit) orbit(gEnd, t, ok, true, scaleMul)

      /* scintille continue durante la festa */
      if (!reduce && after && ex === 0 && crit) {
        for (let i = 0; i < 2; i++) parts.push({ x: gEnd.x + rnd(-1, 1) * g.s * 2.4, y: gEnd.y + rnd(0.2, 1.6) * g.s, vx: rnd(-0.01, 0.01), vy: rnd(-0.07, -0.03), life: 0, max: rnd(1400, 2400), size: rnd(0.8, 2), color: GOLD[(Math.random() * 4) | 0], kind: 'ember', g: -0.00001, drag: 0.995 })
        if (Math.random() < 0.08) emit(gEnd.x + rnd(-1, 1) * W * 0.35, gEnd.y + rnd(-1, 1) * H * 0.3, 1, RAINBOW, 0.02, 'star', { max: 1100, g: 0 })
      }

      /* particelle */
      ctx.save(); ctx.globalCompositeOperation = 'lighter'
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]
        p.life += dt
        if (p.life < 0) continue
        if (p.life > p.max) { parts.splice(i, 1); continue }
        const d = Math.pow(p.drag, dt / 16)
        p.vx *= d; p.vy = p.vy * d + p.g * dt
        p.x += p.vx * dt; p.y += p.vy * dt
        const a = 1 - p.life / p.max
        ctx.globalAlpha = a
        if (p.kind === 'spark') {
          ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.lineCap = 'round'
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 22, p.y - p.vy * 22); ctx.stroke()
        } else if (p.kind === 'star') {
          const r = p.size * 3.2 * (0.6 + 0.4 * Math.sin(p.life / 90))
          ctx.fillStyle = p.color; ctx.beginPath()
          ctx.moveTo(p.x, p.y - r); ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r)
          ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r); ctx.fill()
        } else {
          ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.kind === 'dust' ? 1.4 : 1), 0, Math.PI * 2); ctx.fill()
        }
      }
      ctx.restore()

      /* anelli d'urto */
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i], k = (t - r.t0) / r.dur
        if (k < 0) continue
        if (k >= 1) { rings.splice(i, 1); continue }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = `rgba(${r.color},${(1 - k) * 0.8})`; ctx.lineWidth = r.w * (1 - k) + 0.5
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r * easeOut(k), 0, Math.PI * 2); ctx.stroke(); ctx.restore()
      }

      /* lampo */
      if (flash > 0.01) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.fillStyle = `rgba(${flashColor},${flash})`; ctx.fillRect(0, 0, W, H)
        flash *= Math.pow(0.86, dt / 16)
      }

      if (ex >= 1 && !done) {
        done = true
        logo.classList.remove('egg-hidden'); logo.classList.add('egg-return')
        setTimeout(() => logo.classList.remove('egg-return'), 1200)
        sfx.close(); onDone(); return
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') skip.current() }
    window.addEventListener('keydown', key)
    return () => {
      cancelAnimationFrame(raf); window.removeEventListener('resize', size); window.removeEventListener('keydown', key)
      if (!done) { logo.classList.remove('egg-hidden', 'egg-charge'); sfx.close() }
      void lastG
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div className={`d20-egg ${stage}`} onClick={() => skip.current()} role="dialog" aria-label={result === 20 ? 'Venti naturale' : 'Uno naturale'}>
      <canvas ref={canvas} />
      {stage !== '' && (
        <div className={`d20-text ${result === 20 ? 'crit' : 'fail'}`}>
          <h2 aria-live="polite">{(result === 20 ? 'Venti naturale!' : 'Uno naturale…').split('').map((ch, i) => (
            <span key={i} style={{ animationDelay: `${i * 0.035}s` }}>{ch === ' ' ? ' ' : ch}</span>
          ))}</h2>
          <p>{line}</p>
        </div>
      )}
    </div>,
    document.body,
  )
}
