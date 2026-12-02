/*
 * Modalità 8 bit (easter egg): si accende e si spegne toccando 5 volte di fila
 * il titolo in alto. Resta attiva finché non la si spegne nello stesso modo.
 */

const KEY = 'gc:8bit'
let ac: AudioContext | null = null
let taps: number[] = []

function audio() {
  if (ac) return ac
  try { const C = window.AudioContext ?? (window as any).webkitAudioContext; ac = C ? new C() : null } catch { ac = null }
  return ac
}
function note(freq: number, at: number, dur: number, vol = 0.05, type: OscillatorType = 'square') {
  const a = audio(); if (!a) return
  const o = a.createOscillator(), g = a.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, at)
  g.gain.setValueAtTime(vol, at); g.gain.setValueAtTime(vol, at + dur * 0.8); g.gain.linearRampToValueAtTime(0, at + dur)
  o.connect(g); g.connect(a.destination); o.start(at); o.stop(at + dur + 0.02)
}
function play(seq: [number, number][], step = 0.09, vol = 0.05) {
  const a = audio(); if (!a) return
  let t = a.currentTime + 0.02
  for (const [f, len] of seq) { if (f) note(f, t, step * len * 0.95, vol); t += step * len }
}
const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, E6 = 1318.5, G6 = 1567.98, A5 = 880, F5 = 698.46, D5 = 587.33, G4 = 392

export const isEightBit = () => document.documentElement.classList.contains('eightbit')

/** Da chiamare all'avvio: rimette la modalità se era rimasta accesa. */
export function initEightBit() {
  let on = false
  try { on = localStorage.getItem(KEY) === '1' } catch { /* ignore */ }
  ensureFilter()
  if (on) document.documentElement.classList.add('eightbit')
  document.addEventListener('click', blip, true)
}

function blip(e: MouseEvent) {
  if (!isEightBit()) return
  const el = (e.target as HTMLElement | null)?.closest('button, a, [role=tab], [role=button], input[type=checkbox], select')
  if (!el) return
  const a = audio(); if (!a) return
  const t = a.currentTime
  note(988, t, 0.04, 0.035); note(1319, t + 0.04, 0.06, 0.035)
}

function ensureFilter() {
  if (document.getElementById('eb-defs')) return
  const d = document.createElement('div')
  d.id = 'eb-defs'
  d.setAttribute('aria-hidden', 'true')
  d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'
  // filtro che "pixella" immagini e stemmi
  d.innerHTML = `<svg width="0" height="0"><defs><filter id="eb-pixel" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
    <feFlood x="1.5" y="1.5" height="1" width="1"/><feComposite width="4" height="4"/><feTile result="a"/>
    <feComposite in="SourceGraphic" in2="a" operator="in"/><feMorphology operator="dilate" radius="2"/></filter></defs></svg>`
  document.body.appendChild(d)
}

function overlay(cls: string, text: string, ms: number) {
  const o = document.createElement('div')
  o.className = `eb-screen ${cls}`
  o.setAttribute('aria-hidden', 'true')
  o.innerHTML = `<div class="eb-screen-text">${text}</div>`
  document.body.appendChild(o)
  setTimeout(() => o.remove(), ms)
  return o
}

export function setEightBit(on: boolean) {
  try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* ignore */ }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  try { navigator.vibrate?.(on ? [20, 40, 20, 40, 60] : 60) } catch { /* ignore */ }
  if (on) {
    play([[C5, 1], [E5, 1], [G5, 1], [C6, 1], [0, 1], [G5, 1], [C6, 3], [0, 1], [E6, 1], [G6, 4]], 0.075)
    if (reduce) { document.documentElement.classList.add('eightbit'); return }
    overlay('on', 'MODALITÀ<br>8 BIT', 1700)
    setTimeout(() => document.documentElement.classList.add('eightbit'), 650)
  } else {
    play([[G5, 1], [F5, 1], [E5, 1], [D5, 1], [C5, 2], [G4, 4]], 0.08)
    if (reduce) { document.documentElement.classList.remove('eightbit'); return }
    overlay('off', 'GAME OVER', 1300)
    setTimeout(() => document.documentElement.classList.remove('eightbit'), 700)
  }
}

/** Ogni tocco sul titolo in alto: al quinto tocco ravvicinato cambia modalità. */
export function tapTitle(el?: HTMLElement | null) {
  const now = Date.now()
  taps = [...taps.filter(t => now - t < 2200), now]
  if (taps.length >= 3 && taps.length < 5) {
    // un piccolo segnale che sta per succedere qualcosa
    const a = audio(); if (a) note([A5, C6][taps.length - 3], a.currentTime, 0.05, 0.025)
    if (el) { el.classList.remove('eb-wiggle'); void el.offsetWidth; el.classList.add('eb-wiggle') }
  }
  if (taps.length >= 5) { taps = []; setEightBit(!isEightBit()) }
}
