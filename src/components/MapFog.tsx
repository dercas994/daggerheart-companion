import { useEffect, useRef } from 'react'

/*
 * Nebbia della mappa.
 *  - La parte "dati" è una griglia di bit (1 = svelato), salvata nella mappa.
 *  - La parte visiva sono nuvole che scorrono lente (due strati di rumore che si muovono
 *    in direzioni diverse, più un velo scuro), ritagliate da una maschera sfumata.
 *  - Quando una zona si svela o si copre, la maschera cambia gradualmente: la nebbia si dirada.
 */

export const fogBytes = (cols: number, rows: number, hex: string | null) => {
  const b = new Uint8Array(Math.ceil((cols * rows) / 8))
  if (hex) for (let i = 0; i < b.length && i * 2 < hex.length; i++) b[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0
  return b
}
export const fogHex = (b: Uint8Array) => Array.from(b, x => x.toString(16).padStart(2, '0')).join('')
export const fogGet = (b: Uint8Array, k: number) => (b[k >> 3] >> (k & 7)) & 1
export function fogPaint(b: Uint8Array, cols: number, rows: number, x: number, y: number, r: number, on: boolean) {
  const cx = x * cols, cy = y * rows
  let changed = false
  for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(rows - 1, Math.ceil(cy + r)); j++)
    for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(cols - 1, Math.ceil(cx + r)); i++) {
      if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 > r * r) continue
      const k = j * cols + i, was = fogGet(b, k)
      if (on && !was) { b[k >> 3] |= 1 << (k & 7); changed = true }
      if (!on && was) { b[k >> 3] &= ~(1 << (k & 7)); changed = true }
    }
  return changed
}
/** La cella sotto (x, y) è svelata? */
export const fogRevealed = (b: Uint8Array, cols: number, rows: number, x: number, y: number) =>
  !!fogGet(b, Math.min(rows - 1, Math.floor(y * rows)) * cols + Math.min(cols - 1, Math.floor(x * cols)))

/* --- texture delle nuvole: rumore frattale ripetibile, generato una volta --- */
const cloudCache: Record<string, string> = {}
function cloud(seed: number, tint: [number, number, number]) {
  const key = seed + ':' + tint.join(',')
  if (cloudCache[key]) return cloudCache[key]
  const N = 256
  let s = seed * 9301 + 49297
  const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  const octave = (cells: number) => {
    const g = Array.from({ length: cells * cells }, rand)
    const at = (i: number, j: number) => g[((j + cells) % cells) * cells + ((i + cells) % cells)]
    return (x: number, y: number) => {
      const fx = (x / N) * cells, fy = (y / N) * cells
      const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j
      const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v)
      return (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sv) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sv
    }
  }
  const oct = [4, 8, 16, 32].map(octave), amp = [0.5, 0.27, 0.15, 0.08]
  const c = document.createElement('canvas'); c.width = c.height = N
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(N, N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0
    for (let o = 0; o < 4; o++) v += oct[o](x, y) * amp[o]
    const a = Math.max(0, Math.min(1, (v - 0.38) * 2.4))
    const p = (y * N + x) * 4
    img.data[p] = tint[0]; img.data[p + 1] = tint[1]; img.data[p + 2] = tint[2]; img.data[p + 3] = Math.round(a * 255)
  }
  ctx.putImageData(img, 0, 0)
  return (cloudCache[key] = c.toDataURL('image/png'))
}

/** Rumore per sfrangiare il bordo della nebbia (niente cerchi perfetti). */
function edgeNoise(W: number, H: number, seed = 5) {
  let s = seed * 7919 + 13
  const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  const out = new Float32Array(W * H)
  const layers: [number, number][] = [[18, 0.6], [7, 0.3], [3, 0.1]]
  for (const [cell, amp] of layers) {
    const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2
    const g = Array.from({ length: gw * gh }, rand)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const fx = x / cell, fy = y / cell, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j
      const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v)
      const a = g[j * gw + i], b = g[j * gw + i + 1], c = g[(j + 1) * gw + i], d = g[(j + 1) * gw + i + 1]
      out[y * W + x] += ((a * (1 - su) + b * su) * (1 - sv) + (c * (1 - su) + d * su) * sv) * amp
    }
  }
  return out
}

const PAD = 3 // celle di nebbia piena oltre il bordo, così la sfumatura non si "apre" ai lati

export function FogLayer({ bits, version, cols, rows, w, h, gm }: { bits: Uint8Array; version: number; cols: number; rows: number; w: number; h: number; gm: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const alpha = useRef<Float32Array | null>(null)
  const raf = useRef(0)
  const small = useRef<HTMLCanvasElement | null>(null)
  const big = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const W = cols + PAD * 2, H = rows + PAD * 2
    if (!alpha.current || alpha.current.length !== cols * rows) {
      alpha.current = new Float32Array(cols * rows)
      for (let k = 0; k < cols * rows; k++) alpha.current[k] = fogGet(bits, k) ? 0 : 1
    }
    small.current ??= document.createElement('canvas')
    big.current ??= document.createElement('canvas')
    const sc = small.current, bc = big.current
    sc.width = W; sc.height = H
    const K = 8
    bc.width = W * K; bc.height = H * K
    const sctx = sc.getContext('2d')!, bctx = bc.getContext('2d')!
    const img = sctx.createImageData(W, H)
    const noise = edgeNoise(bc.width, bc.height)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

    const draw = () => {
      const a = alpha.current!
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const ci = i - PAD, cj = j - PAD
        const v = ci < 0 || cj < 0 || ci >= cols || cj >= rows ? 1 : a[cj * cols + ci]
        const p = (j * W + i) * 4
        img.data[p] = img.data[p + 1] = img.data[p + 2] = 0
        img.data[p + 3] = Math.round(v * 255)
      }
      sctx.putImageData(img, 0, 0)
      bctx.clearRect(0, 0, bc.width, bc.height)
      bctx.imageSmoothingEnabled = true
      bctx.filter = `blur(${K * 1.1}px)`
      bctx.drawImage(sc, 0, 0, bc.width, bc.height)
      bctx.filter = 'none'
      // bordo sfrangiato: il rumore decide dove la nebbia arriva prima o dopo
      const im = bctx.getImageData(0, 0, bc.width, bc.height), d = im.data
      for (let q = 0, n = 0; q < d.length; q += 4, n++) {
        const a = d[q + 3] / 255
        if (a <= 0.001 || a >= 0.999) continue
        const v = (a - 0.5 + (noise[n] - 0.5) * 0.7) * 1.45 + 0.5
        d[q + 3] = Math.round(Math.max(0, Math.min(1, v)) * 255)
      }
      bctx.putImageData(im, 0, 0)
      const url = `url(${bc.toDataURL('image/png')})`
      const s = el.current?.style
      if (s) {
        s.setProperty('mask-image', url); s.setProperty('-webkit-mask-image', url)
        const size = `${(w * W) / cols}px ${(h * H) / rows}px`, pos = `${(-w * PAD) / cols}px ${(-h * PAD) / rows}px`
        s.setProperty('mask-size', size); s.setProperty('-webkit-mask-size', size)
        s.setProperty('mask-position', pos); s.setProperty('-webkit-mask-position', pos)
      }
    }
    // la nebbia si dirada (o si richiude) un po' alla volta
    const step = () => {
      const a = alpha.current!
      let moving = false
      for (let k = 0; k < a.length; k++) {
        const target = fogGet(bits, k) ? 0 : 1
        if (a[k] !== target) {
          const d = target - a[k]
          a[k] = reduce || Math.abs(d) < 0.03 ? target : a[k] + d * 0.12
          moving = true
        }
      }
      draw()
      if (moving) raf.current = requestAnimationFrame(step)
    }
    cancelAnimationFrame(raf.current)
    step()
    return () => cancelAnimationFrame(raf.current)
  }, [bits, version, cols, rows, w, h])

  const tile = Math.round(Math.min(w, h) * 0.7)
  return (
    <div ref={el} className={`map-fog ${gm ? 'gm' : ''}`} aria-hidden="true" style={{ ['--tile' as string]: `${tile}px` }}>
      <div className="fog-veil" />
      <div className="fog-cloud a" style={{ backgroundImage: `url(${cloud(7, [150, 142, 186])})`, backgroundSize: `${tile}px ${tile}px` }} />
      <div className="fog-cloud b" style={{ backgroundImage: `url(${cloud(23, [205, 198, 230])})`, backgroundSize: `${tile * 1.6}px ${tile * 1.6}px`, ['--tile' as string]: `${tile * 1.6}px` }} />
      <div className="fog-cloud c" style={{ backgroundImage: `url(${cloud(41, [90, 84, 120])})`, backgroundSize: `${tile * 0.6}px ${tile * 0.6}px`, ['--tile' as string]: `${tile * 0.6}px` }} />
    </div>
  )
}
