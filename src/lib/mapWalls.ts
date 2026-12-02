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
  let x = ax, y = ay
  // se per qualche motivo parto dentro un muro, lascio muovere liberamente fino a uscirne
  const stuck = wallAt(w, ax, ay)
  for (let s = 0; s < n; s++) {
    const nx = x + dx, ny = y + dy
    if (stuck || !wallAt(w, nx, ny)) { x = nx; y = ny; continue }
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
