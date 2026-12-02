import { memo, useEffect, useRef } from 'react'
import { lineFree, type Walls } from '../lib/mapWalls'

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
/** Stanza (alla risoluzione della nebbia) in cui si trova il punto, 0 se corridoio. */
export const roomAt = (rooms: Uint8Array | null | undefined, cols: number, rows: number, x: number, y: number) =>
  rooms ? rooms[Math.min(rows - 1, Math.floor(y * rows)) * cols + Math.min(cols - 1, Math.floor(x * cols))] ?? 0 : 0

/** Visione di un PG: svela il cerchio intorno, ma non oltre i muri; dentro una stanza la stanza intera. */
export function fogSee(b: Uint8Array, cols: number, rows: number, x: number, y: number, r: number, walls: Walls | null, rooms?: Uint8Array | null) {
  const cx = x * cols, cy = y * rows
  let changed = false
  const rid = roomAt(rooms, cols, rows, x, y)
  if (rid) {
    for (let k = 0; k < cols * rows; k++) if (rooms![k] === rid && !fogGet(b, k)) { b[k >> 3] |= 1 << (k & 7); changed = true }
    r = Math.min(r, 2)
  }
  for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(rows - 1, Math.ceil(cy + r)); j++)
    for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(cols - 1, Math.ceil(cx + r)); i++) {
      const k = j * cols + i
      if (fogGet(b, k) || (i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 > r * r) continue
      if (!lineFree(walls, x, y, (i + 0.5) / cols, (j + 0.5) / rows)) continue
      b[k >> 3] |= 1 << (k & 7); changed = true
    }
  return changed
}
/** La cella sotto (x, y) è svelata? */
export const fogRevealed = (b: Uint8Array, cols: number, rows: number, x: number, y: number) =>
  !!fogGet(b, Math.min(rows - 1, Math.floor(y * rows)) * cols + Math.min(cols - 1, Math.floor(x * cols)))

/* --- texture delle nuvole: rumore frattale ripetibile, generato una volta --- */
const cloudCache: Record<string, string> = {}
const cloudCanvas: Record<string, HTMLCanvasElement> = {}
function cloudTex(seed: number, tint: [number, number, number]) { cloud(seed, tint); return cloudCanvas[seed + ':' + tint.join(',')] }
function cloud(seed: number, tint: [number, number, number]) {
  const key = seed + ':' + tint.join(',')
  if (cloudCache[key]) return cloudCache[key]
  const N = 512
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
  const oct = [3, 6, 12, 24].map(octave), amp = [0.52, 0.28, 0.14, 0.06]
  const c = document.createElement('canvas'); c.width = c.height = N
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(N, N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0
    for (let o = 0; o < 4; o++) v += oct[o](x, y) * amp[o]
    const t = Math.max(0, Math.min(1, (v - 0.3) * 1.9))
    const a = t * t * (3 - 2 * t)
    const p = (y * N + x) * 4
    img.data[p] = tint[0]; img.data[p + 1] = tint[1]; img.data[p + 2] = tint[2]; img.data[p + 3] = Math.round(a * 255)
  }
  ctx.putImageData(img, 0, 0)
  cloudCanvas[key] = c
  return (cloudCache[key] = c.toDataURL('image/png'))
}

/** Rumore per sfrangiare il bordo della nebbia (niente cerchi perfetti). */
function edgeNoise(W: number, H: number, scale = 1, seed = 5) {
  let s = seed * 7919 + 13
  const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  const out = new Float32Array(W * H)
  const layers: [number, number][] = [[18 * scale, 0.62], [8 * scale, 0.28], [4 * scale, 0.1]]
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

const noiseCache: Record<string, Float32Array> = {}

/** Disegna una maschera sfumata e sfrangiata da una griglia di valori 0..1 (1 = coperto). */
class MaskPainter {
  sc = document.createElement('canvas'); bc = document.createElement('canvas'); K: number
  constructor(public cols: number, public rows: number, K: number) {
    this.K = K
    const W = cols + PAD * 2, H = rows + PAD * 2
    this.sc.width = W; this.sc.height = H; this.bc.width = W * K; this.bc.height = H * K
  }
  apply(a: Float32Array, el: HTMLElement | null, w: number, h: number, outside: number) {
    this.render(a, outside)
    this.css(el, w, h)
  }
  render(a: Float32Array, outside: number) {
    const { cols, rows, K, sc, bc } = this
    const W = cols + PAD * 2, H = rows + PAD * 2
    const sctx = sc.getContext('2d')!, bctx = bc.getContext('2d', { willReadFrequently: true })!
    const img = sctx.createImageData(W, H)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const ci = i - PAD, cj = j - PAD
      const v = ci < 0 || cj < 0 || ci >= cols || cj >= rows ? outside : a[cj * cols + ci]
      img.data[(j * W + i) * 4 + 3] = Math.round(v * 255)
    }
    sctx.putImageData(img, 0, 0)
    bctx.clearRect(0, 0, bc.width, bc.height)
    bctx.imageSmoothingEnabled = true
    bctx.filter = `blur(${K * 1.1}px)`
    bctx.drawImage(sc, 0, 0, bc.width, bc.height)
    bctx.filter = 'none'
    const key = bc.width + 'x' + bc.height
    const noise = (noiseCache[key] ??= edgeNoise(bc.width, bc.height, K / 6))
    const im = bctx.getImageData(0, 0, bc.width, bc.height), d = im.data
    for (let q = 3, n = 0; q < d.length; q += 4, n++) {
      const x = d[q] / 255
      if (x <= 0.001 || x >= 0.999) continue
      d[q] = Math.round(Math.max(0, Math.min(1, (x - 0.5 + (noise[n] - 0.5) * 0.6) * 1.2 + 0.5)) * 255)
    }
    bctx.putImageData(im, 0, 0)
  }
  /** Disegna la maschera su un canvas grande w × h (per la versione telefono). */
  drawOn(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const { cols, rows, bc } = this
    ctx.drawImage(bc, (-w * PAD) / cols, (-h * PAD) / rows, (w * (cols + PAD * 2)) / cols, (h * (rows + PAD * 2)) / rows)
  }
  css(el: HTMLElement | null, w: number, h: number) {
    const { cols, rows, bc } = this
    const W = cols + PAD * 2, H = rows + PAD * 2
    const st = el?.style
    if (!st) return
    const data = bc.toDataURL('image/png')
    const size = `${(w * W) / cols}px ${(h * H) / rows}px`, pos = `${(-w * PAD) / cols}px ${(-h * PAD) / rows}px`
    // la nuova maschera si applica solo quando l'immagine è già decodificata:
    // altrimenti per un istante il browser mostra la nebbia piena (gli "scatti neri")
    const seq = ++this.seq
    const pic = new Image()
    pic.src = data
    const set = () => {
      if (seq < this.shown) return
      this.shown = seq
      const url = `url(${data})`
      st.setProperty('mask-image', url); st.setProperty('-webkit-mask-image', url)
      st.setProperty('mask-size', size); st.setProperty('-webkit-mask-size', size)
      st.setProperty('mask-position', pos); st.setProperty('-webkit-mask-position', pos)
      // tengo vive le ultime immagini, così il browser le ha ancora in memoria
      this.keep.push(pic); if (this.keep.length > 3) this.keep.shift()
    }
    pic.decode().then(set, set)
  }
  seq = 0; shown = 0; keep: HTMLImageElement[] = []
}

/**
 * Nebbia vera e propria (zone mai viste) e, con la visione dei PG, una penombra sulle zone
 * già esplorate che in questo momento nessun personaggio vede. Tutto si muove con i segnalini.
 */
export const FogLayer = memo(function FogLayer({ bits, version, cols, rows, w, h, gm, vision, radius, px, walls, wallsVer, rooms }: {
  bits: Uint8Array; version: number; cols: number; rows: number; w: number; h: number; gm: boolean
  vision: { x: number; y: number }[] | null; radius: number
  walls?: Walls | null; wallsVer?: number
  /** stanze alla risoluzione della nebbia: entrare in una stanza la fa vedere tutta */
  rooms?: Uint8Array | null
  /** larghezza in pixel veri con cui la mappa appare sullo schermo: la nebbia si disegna a quella definizione */
  px?: number
}) {
  const fogEl = useRef<HTMLDivElement>(null), dimEl = useRef<HTMLDivElement>(null)
  const cvEl = useRef<HTMLCanvasElement>(null)
  const layers = useRef<{ w: number; h: number; clouds: HTMLCanvasElement; tmp: HTMLCanvasElement } | null>(null)
  // definizione della nebbia: quella dello schermo, ma con un tetto (i telefoni hanno poca memoria)
  const mobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  const cap = mobile ? 1100 : 2400
  const k = Math.min(1, Math.max(600, Math.min(cap, px ?? 900)) / w, cap / Math.max(w, h))
  const fw = Math.round(w * k), fh = Math.round(h * k)
  const st = useRef<{ fog: Float32Array; dim: Float32Array; tf: Float32Array; td: Float32Array; pf: MaskPainter; pd: MaskPainter; raf: number; w: number; h: number } | null>(null)

  // bersagli: 1 = coperto
  const n = cols * rows
  if (!st.current || st.current.fog.length !== n) {
    const fog = new Float32Array(n), dim = new Float32Array(n)
    for (let k = 0; k < n; k++) fog[k] = fogGet(bits, k) ? 0 : 1
    st.current = { fog, dim, tf: new Float32Array(n), td: new Float32Array(n), pf: new MaskPainter(cols, rows, mobile ? 6 : 12), pd: new MaskPainter(cols, rows, mobile ? 4 : 8), raf: 0, w, h }
  }
  const S = st.current
  S.w = fw; S.h = fh
  for (let k = 0; k < n; k++) S.tf[k] = fogGet(bits, k) ? 0 : 1
  if (vision && radius > 0) {
    S.td.fill(1)
    const r2 = radius * radius
    for (const v of vision) {
      const cx = v.x * cols, cy = v.y * rows
      const rid = roomAt(rooms, cols, rows, v.x, v.y)
      let rr = radius, rr2 = r2
      if (rid) { for (let k = 0; k < n; k++) if (rooms![k] === rid) S.td[k] = 0; rr = Math.min(radius, 2); rr2 = rr * rr }
      for (let j = Math.max(0, Math.floor(cy - rr)); j <= Math.min(rows - 1, Math.ceil(cy + rr)); j++)
        for (let i = Math.max(0, Math.floor(cx - rr)); i <= Math.min(cols - 1, Math.ceil(cx + rr)); i++)
          if (S.td[j * cols + i] && (i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= rr2 && lineFree(walls ?? null, v.x, v.y, (i + 0.5) / cols, (j + 0.5) / rows)) S.td[j * cols + i] = 0
    }
    for (let k = 0; k < n; k++) if (S.tf[k]) S.td[k] = 0 // dove c'è nebbia piena la penombra non serve
  } else S.td.fill(0)
  const visKey = vision ? vision.map(v => v.x.toFixed(3) + ',' + v.y.toFixed(3)).join(';') : ''

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0, pf = false, pd = false
    const compose = () => {
      const cv = cvEl.current
      if (!cv) return
      const W = S.w, H = S.h
      if (!layers.current || layers.current.w !== W || layers.current.h !== H) {
        const clouds = document.createElement('canvas'); clouds.width = W; clouds.height = H
        const c = clouds.getContext('2d')!
        const g = c.createRadialGradient(W * 0.4, H * 0.35, 0, W * 0.4, H * 0.35, Math.max(W, H) * 0.8)
        g.addColorStop(0, '#1a1730'); g.addColorStop(0.7, '#0d0c19'); g.addColorStop(1, '#08070f')
        c.fillStyle = g; c.fillRect(0, 0, W, H)
        const tile = Math.round(Math.min(W, H) * 0.7)
        for (const [seed, tint, scale, alpha] of [[7, [150, 142, 186], 1, 0.75], [23, [205, 198, 230], 1.6, 0.3], [41, [90, 84, 120], 0.6, 0.6]] as [number, [number, number, number], number, number][]) {
          const t = cloudTex(seed, tint), size = tile * scale
          c.globalAlpha = alpha
          for (let y = 0; y < H; y += size) for (let x = 0; x < W; x += size) c.drawImage(t, x, y, size, size)
        }
        c.globalAlpha = 1
        const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H
        layers.current = { w: W, h: H, clouds, tmp }
        cv.width = W; cv.height = H
      }
      const L = layers.current, ctx = cv.getContext('2d')!, t = L.tmp.getContext('2d')!
      ctx.clearRect(0, 0, W, H)
      // penombra
      t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, W, H)
      t.fillStyle = gm ? 'rgba(7, 6, 16, .3)' : 'rgba(7, 6, 16, .62)'; t.fillRect(0, 0, W, H)
      t.globalCompositeOperation = 'destination-in'; S.pd.drawOn(t, W, H)
      ctx.drawImage(L.tmp, 0, 0)
      // nebbia
      t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, W, H)
      t.drawImage(L.clouds, 0, 0)
      t.globalCompositeOperation = 'destination-in'; S.pf.drawOn(t, W, H)
      ctx.globalAlpha = gm ? 0.6 : 1
      ctx.drawImage(L.tmp, 0, 0)
      ctx.globalAlpha = 1
    }
    const step = () => {
      let moving = false
      const ease = (a: Float32Array, t: Float32Array, speed: number) => {
        let m = false
        for (let k = 0; k < a.length; k++) if (a[k] !== t[k]) {
          const d = t[k] - a[k]
          a[k] = reduce || Math.abs(d) < 0.03 ? t[k] : a[k] + d * speed
          m = true
        }
        return m
      }
      const sp = mobile ? 2 : 1
      const mf = ease(S.fog, S.tf, 0.2 * sp), md = ease(S.dim, S.td, 0.25 * sp)
      frame++
      const draw = !S.raf || !mobile || frame % 2 === 0 || !(mf || md)
      if (mf) pf = true
      if (md) pd = true
      if (mobile) {
        // telefono: un solo canvas, niente maschere CSS (più leggero, niente sfarfallii)
        if (draw && (pf || pd || !S.raf)) {
          if (pf || !S.raf) S.pf.render(S.fog, 1)
          if (pd || !S.raf) S.pd.render(S.dim, 0)
          compose(); pf = pd = false
        }
      } else {
        if (draw && (pf || !S.raf)) { S.pf.apply(S.fog, fogEl.current, S.w, S.h, 1); pf = false }
        if (draw && (pd || !S.raf)) { S.pd.apply(S.dim, dimEl.current, S.w, S.h, 0); pd = false }
      }
      moving = mf || md
      S.raf = moving ? requestAnimationFrame(step) : 0
    }
    cancelAnimationFrame(S.raf); S.raf = 0
    step()
    return () => { cancelAnimationFrame(S.raf); S.raf = 0 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, visKey, radius, cols, rows, fw, fh, bits, wallsVer, gm, rooms])

  const tile = Math.round(Math.min(fw, fh) * 0.7)
  if (mobile) return (
    <div className="map-fog-wrap" style={{ width: fw, height: fh, transform: `scale(${1 / k})` }}>
      <canvas ref={cvEl} className="map-fog-canvas" style={{ width: fw, height: fh }} aria-hidden="true" />
    </div>
  )
  return (
    <div className={`map-fog-wrap ${mobile ? 'still' : ''}`} style={{ width: fw, height: fh, transform: `scale(${1 / k})` }}>
      <div ref={dimEl} className={`map-dim ${gm ? 'gm' : ''}`} aria-hidden="true" />
      <div ref={fogEl} className={`map-fog ${gm ? 'gm' : ''}`} aria-hidden="true" style={{ ['--tile' as string]: `${tile}px` }}>
        <div className="fog-veil" />
        <div className="fog-cloud a" style={{ backgroundImage: `url(${cloud(7, [150, 142, 186])})`, backgroundSize: `${tile}px ${tile}px` }} />
        <div className="fog-cloud b" style={{ backgroundImage: `url(${cloud(23, [205, 198, 230])})`, backgroundSize: `${tile * 1.6}px ${tile * 1.6}px`, ['--tile' as string]: `${tile * 1.6}px` }} />
        <div className="fog-cloud c" style={{ backgroundImage: `url(${cloud(41, [90, 84, 120])})`, backgroundSize: `${tile * 0.6}px ${tile * 0.6}px`, ['--tile' as string]: `${tile * 0.6}px` }} />
      </div>
    </div>
  )
})
