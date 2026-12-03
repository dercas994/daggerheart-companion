import type { FoeView } from './types'

export const FOE_STATES = ['Illeso', 'Ferito', 'Malconcio', 'Allo stremo', 'Abbattuto'] as const

/** Stato descrittivo di un nemico dai PF segnati: i giocatori non vedono i numeri. */
export function foeState(marked: number, max: number, defeated: boolean): FoeView['state'] {
  if (defeated || (max > 0 && marked >= max)) return 4
  if (marked <= 0 || max <= 0) return 0
  const r = marked / max
  return r < 0.4 ? 1 : r < 0.75 ? 2 : 3
}
