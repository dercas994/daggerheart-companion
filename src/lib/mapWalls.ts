/*
 * Muri della mappa: griglia di bit (1 = muro), più fitta di quella della nebbia.
 * Servono a fermare i segnalini dei giocatori e a non far vedere oltre un muro.
 * Il master può farli rilevare dall'immagine (le linee scure) e poi ritoccarli a mano.
 */

export interface Walls { b: Uint8Array; cols: number; rows: number }

export const wallBytes = (cols: number, rows: number, hex: string | null | undefined) => {
  const b = new Uint8Array(Math.ceil((cols * rows) / 8))
  if (hex) for (let i = 0; i < b.length && i * 2 < hex.length; i++) b[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0
  return b
}
export const wallHex = (b: Uint8Array) => Array.from(b, x => x.toString(16).padStart(2, '0')).join('')
const bit = (b: Uint8Array, k: number) => (b[k >> 3] >> (k & 7)) & 1

export function wallAt(w: Walls, x: number, y: number) {
  const i = Math.min(w.cols - 1, Math.max(0, Math.floor(x * w.cols))), j = Math.min(w.rows - 1, Math.max(0, Math.floor(y * w.rows)))
  return !!bit(w.b, j * w.cols + i)
}

/** Nessun muro tra A e B (gli estremi esclusi)? */
export function lineFree(w: Walls | null, ax: number, ay: number, bx: number, by: number) {
  if (!w) return true
  const n = Math.ceil(Math.max(Math.abs(bx - ax) * w.cols, Math.abs(by - ay) * w.rows) * 1.5)
  for (let s = 1; s < n; s++) {
    const t = s / n
    if (wallAt(w, ax + (bx - ax) * t, ay + (by - ay) * t)) return false
  }
  return true
}

/** Il punto più lontano raggiungibile andando da A verso B senza attraversare muri. */
export function reach(w: Walls | null, ax: number, ay: number, bx: number, by: number) {
  if (!w) return { x: bx, y: by }
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax) * w.cols, Math.abs(by - ay) * w.rows) * 3))
  const dx = (bx - ax) / n, dy = (by - ay) / n
  const cell = (x: number, y: number) => Math.min(w.cols - 1, Math.max(0, Math.floor(x * w.cols))) + Math.min(w.rows - 1, Math.max(0, Math.floor(y * w.rows))) * w.cols
  let x = ax, y = ay
  // se parto dentro un muro (segnalino messo sopra il bordo) posso solo uscirne, non attraversarlo
  let stuck = wallAt(w, ax, ay)
  const free = (fx: number, fy: number) => {
    if (wallAt(w, fx, fy)) return false
    // niente passaggi in diagonale tra due blocchi di muro che si toccano per lo spigolo
    const c0 = cell(x, y), c1 = cell(fx, fy)
    if (c0 !== c1 && c0 % w.cols !== c1 % w.cols && Math.floor(c0 / w.cols) !== Math.floor(c1 / w.cols))
      if (wallAt(w, fx, y) && wallAt(w, x, fy)) return false
    return true
  }
  for (let s = 0; s < n; s++) {
    const nx = x + dx, ny = y + dy
    if (stuck) {
      x = nx; y = ny
      if (!wallAt(w, x, y)) stuck = false
      else if (s > n / 2 && wallAt(w, bx, by)) break
      continue
    }
    if (free(nx, ny)) { x = nx; y = ny; continue }
    // scivola lungo il muro
    if (dx && !wallAt(w, nx, y)) { x = nx; continue }
    if (dy && !wallAt(w, x, ny)) { y = ny; continue }
    break
  }
  return { x, y }
}

export function wallPaint(w: Walls, x: number, y: number, r: number, on: boolean) {
  const cx = x * w.cols, cy = y * w.rows
  let changed = false
  for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(w.rows - 1, Math.ceil(cy + r)); j++)
    for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(w.cols - 1, Math.ceil(cx + r)); i++) {
      if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 > r * r) continue
      const k = j * w.cols + i, was = bit(w.b, k)
      if (on && !was) { w.b[k >> 3] |= 1 << (k & 7); changed = true }
      if (!on && was) { w.b[k >> 3] &= ~(1 << (k & 7)); changed = true }
    }
  return changed
}

/**
 * Rileva i muri dall'immagine: le zone più scure (linee spesse dei muri nelle mappe da gioco).
 * level 1 = solo i neri più netti, 3 = anche i grigi scuri.
 */
export async function detectWalls(url: string, cols: number, rows: number, level: 1 | 2 | 3): Promise<Uint8Array> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.referrerPolicy = 'no-referrer'
  await new Promise<void>((ok, ko) => { img.onload = () => ok(); img.onerror = () => ko(new Error('Non riesco a leggere l’immagine: caricala dal telefono o dal computer invece che da un link.')); img.src = url })
  const S = 3, W = cols * S, H = rows * S
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, W, H)
  let data: Uint8ClampedArray
  try { data = ctx.getImageData(0, 0, W, H).data } catch { throw new Error('Non riesco a leggere l’immagine: caricala dal telefono o dal computer invece che da un link.') }
  const lum = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]
  // soglia: i pixel più scuri dell'immagine
  const sorted = Float32Array.from(lum).sort()
  const pct = level === 1 ? 0.07 : level === 2 ? 0.13 : 0.22
  const median = sorted[Math.floor(sorted.length / 2)]
  // un muro è scuro in assoluto e molto più scuro del "tipico" della mappa
  const rel = level === 1 ? 0.55 : level === 2 ? 0.65 : 0.75
  const thr = Math.min(level === 1 ? 70 : level === 2 ? 85 : 100, sorted[Math.floor(sorted.length * pct)] + 4, median * rel)
  const out = new Uint8Array(Math.ceil((cols * rows) / 8))
  const grid = new Uint8Array(cols * rows)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let dark = 0
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (lum[(j * S + y) * W + i * S + x] <= thr) dark++
    if (dark >= Math.ceil(S * S * 0.45)) grid[j * cols + i] = 1
  }
  // pulizia: tolgo i puntini isolati (testo, ombre, dettagli)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i
    if (!grid[k]) continue
    let n = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue
      const x = i + dx, y = j + dy
      if (x >= 0 && y >= 0 && x < cols && y < rows && grid[y * cols + x]) n++
    }
    if (n >= 2) out[k >> 3] |= 1 << (k & 7)
  }
  return out
}

/**
 * Rileva l'edificio: lo "sfondo" (roccia, terra, vuoti neri) è la parte più scura della mappa.
 * Soglia automatica (metodo di Otsu) sulla luminosità; diventa muro lo sfondo collegato al bordo
 * dell'immagine e le sacche molto scure chiuse dentro l'edificio. Il contorno si allarga di una
 * cella verso l'interno, così i segnalini si fermano sul muro e non sulla roccia.
 */
export async function detectBuilding(url: string, cols: number, rows: number, strength: 1 | 2 | 3 = 2): Promise<Uint8Array> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.referrerPolicy = 'no-referrer'
  const fail = () => new Error('Non riesco a leggere l’immagine: caricala dal telefono o dal computer invece che da un link.')
  await new Promise<void>((ok, ko) => { img.onload = () => ok(); img.onerror = () => ko(fail()); img.src = url })
  const S = 2, W = cols * S, H = rows * S
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, W, H)
  let d: Uint8ClampedArray
  try { d = ctx.getImageData(0, 0, W, H).data } catch { throw fail() }
  const N = W * H
  const lum = new Float32Array(N)
  for (let i = 0; i < N; i++) lum[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]
  // soglia di Otsu
  const hist = new Float64Array(256)
  for (let i = 0; i < N; i++) hist[Math.min(255, lum[i] | 0)]++
  let total = 0; for (let t = 0; t < 256; t++) total += t * hist[t]
  let w0 = 0, s0 = 0, best = 0, otsu = 80
  for (let t = 0; t < 256; t++) {
    w0 += hist[t]; if (!w0) continue
    const w1 = N - w0; if (!w1) break
    s0 += t * hist[t]
    const m0 = s0 / w0, m1 = (total - s0) / w1, v = w0 * w1 * (m0 - m1) ** 2
    if (v > best) { best = v; otsu = t }
  }
  const thr = otsu + [0, -14, -8, -2][strength]
  const bg = new Uint8Array(N)
  for (let i = 0; i < N; i++) if (lum[i] < thr) bg[i] = 1
  // componenti scure: quelle che toccano il bordo sono fuori; dentro, solo i vuoti molto scuri e grandi
  const out = new Uint8Array(N)
  const comp = new Int32Array(N).fill(-1)
  const stack: number[] = []
  const members: number[] = []
  for (let s = 0; s < N; s++) {
    if (!bg[s] || comp[s] >= 0) continue
    members.length = 0
    let edge = false, sum = 0
    stack.push(s); comp[s] = s
    while (stack.length) {
      const i = stack.pop()!, x = i % W, y = (i / W) | 0
      members.push(i); sum += lum[i]
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge = true
      if (x > 0 && bg[i - 1] && comp[i - 1] < 0) { comp[i - 1] = s; stack.push(i - 1) }
      if (x < W - 1 && bg[i + 1] && comp[i + 1] < 0) { comp[i + 1] = s; stack.push(i + 1) }
      if (y > 0 && bg[i - W] && comp[i - W] < 0) { comp[i - W] = s; stack.push(i - W) }
      if (y < H - 1 && bg[i + W] && comp[i + W] < 0) { comp[i + W] = s; stack.push(i + W) }
    }
    const keep = edge || (members.length > N * 0.002 && sum / members.length < thr * 0.78)
    if (keep) for (const i of members) out[i] = 1
  }
  // griglia: muro se la cella è almeno per metà sfondo
  const g = new Uint8Array(cols * rows)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let n = 0
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) n += out[(j * S + y) * W + i * S + x]
    if (n >= 2) g[j * cols + i] = 1
  }
  // allargo di una cella verso l'interno (bordo del muro)
  const res = new Uint8Array(Math.ceil((cols * rows) / 8))
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let hit = false
    for (let dy = -1; dy <= 1 && !hit; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = i + dx, y = j + dy
      if (x >= 0 && y >= 0 && x < cols && y < rows && g[y * cols + x]) { hit = true; break }
    }
    const k = j * cols + i
    if (hit) res[k >> 3] |= 1 << (k & 7)
  }
  return res
}

/**
 * Stanze: le zone larghe tra i muri. Distanza di ogni cella libera dal muro più vicino; le celle
 * lontane almeno T dal muro sono il "cuore" delle stanze (nei corridoi stretti non ce ne sono);
 * allargando i cuori di T si ritrova la forma della stanza senza i corridoi (apertura morfologica).
 */
export function computeRooms(w: Walls, T?: number): { labels: Int16Array; count: number } {
  // senza T scelgo da solo la "larghezza minima di una stanza" che separa più stanze
  if (T === undefined) {
    let best = roomsAt(w, 4)
    for (const t of [5, 6, 7, 8, 10]) { const r = roomsAt(w, t); if (r.count > best.count) best = r }
    return best
  }
  return roomsAt(w, T)
}
function roomsAt(w: Walls, T: number): { labels: Int16Array; count: number } {
  const { cols, rows } = w, N = cols * rows, INF = 1e9
  const chamfer = (d: Float32Array) => {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i
      let v = d[k]
      if (i > 0) v = Math.min(v, d[k - 1] + 1)
      if (j > 0) { v = Math.min(v, d[k - cols] + 1); if (i > 0) v = Math.min(v, d[k - cols - 1] + 1.414); if (i < cols - 1) v = Math.min(v, d[k - cols + 1] + 1.414) }
      d[k] = v
    }
    for (let j = rows - 1; j >= 0; j--) for (let i = cols - 1; i >= 0; i--) {
      const k = j * cols + i
      let v = d[k]
      if (i < cols - 1) v = Math.min(v, d[k + 1] + 1)
      if (j < rows - 1) { v = Math.min(v, d[k + cols] + 1); if (i < cols - 1) v = Math.min(v, d[k + cols + 1] + 1.414); if (i > 0) v = Math.min(v, d[k + cols - 1] + 1.414) }
      d[k] = v
    }
  }
  const wall = new Uint8Array(N)
  for (let k = 0; k < N; k++) wall[k] = (w.b[k >> 3] >> (k & 7)) & 1
  const dw = new Float32Array(N)
  for (let k = 0; k < N; k++) dw[k] = wall[k] ? 0 : INF
  chamfer(dw)
  const dc = new Float32Array(N)
  for (let k = 0; k < N; k++) dc[k] = !wall[k] && dw[k] >= T ? 0 : INF
  chamfer(dc)
  const open = new Uint8Array(N)
  for (let k = 0; k < N; k++) if (!wall[k] && dc[k] <= T + 0.5) open[k] = 1
  // 1) i cuori delle stanze, ognuno con il suo numero
  const labels = new Int16Array(N)
  const core = new Uint8Array(N)
  for (let k = 0; k < N; k++) if (!wall[k] && dw[k] >= T) core[k] = 1
  let count = 0
  const stack: number[] = [], members: number[] = []
  const seen = new Uint8Array(N)
  const minCore = T * T
  for (let s0 = 0; s0 < N; s0++) {
    if (!core[s0] || seen[s0]) continue
    members.length = 0
    stack.push(s0); seen[s0] = 1
    while (stack.length) {
      const k = stack.pop()!, i = k % cols
      members.push(k)
      for (const n of [i > 0 ? k - 1 : -1, i < cols - 1 ? k + 1 : -1, k - cols, k + cols]) if (n >= 0 && n < N && core[n] && !seen[n]) { seen[n] = 1; stack.push(n) }
    }
    if (members.length < minCore || count >= 255) continue
    count++
    for (const k of members) labels[k] = count
  }
  // 2) ogni stanza si allarga fino ai muri (solo dentro la zona "aperta"): nelle porte strette
  //    vince il cuore più vicino, così due stanze vicine restano distinte
  let front: number[] = []
  for (let k = 0; k < N; k++) if (labels[k]) front.push(k)
  for (let step = 0; step <= T + 1 && front.length; step++) {
    const next: number[] = []
    for (const k of front) {
      const i = k % cols
      for (const n of [i > 0 ? k - 1 : -1, i < cols - 1 ? k + 1 : -1, k - cols, k + cols, i > 0 ? k - cols - 1 : -1, i < cols - 1 ? k - cols + 1 : -1, i > 0 ? k + cols - 1 : -1, i < cols - 1 ? k + cols + 1 : -1]) {
        if (n < 0 || n >= N || labels[n] || !open[n]) continue
        labels[n] = labels[k]; next.push(n)
      }
    }
    front = next
  }
  return { labels, count }
}

/** Le stanze alla risoluzione della nebbia (un byte per cella, 0 = nessuna stanza). */
export function roomsForFog(labels: Int16Array, w: Walls, fogCols: number, fogRows: number) {
  const out = new Uint8Array(fogCols * fogRows)
  for (let j = 0; j < fogRows; j++) for (let i = 0; i < fogCols; i++) {
    const votes = new Map<number, number>()
    for (const [ox, oy] of [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const wx = Math.min(w.cols - 1, Math.floor(((i + ox) / fogCols) * w.cols)), wy = Math.min(w.rows - 1, Math.floor(((j + oy) / fogRows) * w.rows))
      const l = labels[wy * w.cols + wx]
      votes.set(l, (votes.get(l) ?? 0) + 1)
    }
    let best = 0, bn = 0
    for (const [l, n] of votes) if (l && n > bn) { bn = n; best = l }
    if (bn >= 3) out[j * fogCols + i] = best
  }
  return out
}
