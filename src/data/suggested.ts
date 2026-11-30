import type { TraitKey } from '../lib/types'

type T = Record<TraitKey, number>
const t = (agility: number, strength: number, finesse: number, instinct: number, presence: number, knowledge: number): T =>
  ({ agility, strength, finesse, instinct, presence, knowledge })

/**
 * Tratti consigliati per classe. Le nove classi del manuale base hanno i valori delle
 * guide del personaggio; per le altre è una proposta dell'app, costruita sul loro stile di gioco.
 */
export const SUGGESTED_TRAITS: Record<string, { traits: T; fromBook: boolean }> = {
  bard: { traits: t(0, -1, 1, 0, 2, 1), fromBook: true },
  druid: { traits: t(1, 0, 1, 2, -1, 0), fromBook: true },
  guardian: { traits: t(1, 2, -1, 0, 1, 0), fromBook: true },
  ranger: { traits: t(2, 0, 1, 1, -1, 0), fromBook: true },
  rogue: { traits: t(1, -1, 2, 0, 1, 0), fromBook: true },
  seraph: { traits: t(0, 2, 0, 1, 1, -1), fromBook: true },
  sorcerer: { traits: t(0, -1, 1, 2, 1, 0), fromBook: true },
  warrior: { traits: t(2, 1, 0, 1, -1, 0), fromBook: true },
  wizard: { traits: t(-1, 0, 0, 1, 1, 2), fromBook: true },
  assassin: { traits: t(2, 0, 1, 1, -1, 0), fromBook: false },
  brawler: { traits: t(1, 2, 0, 1, 0, -1), fromBook: false },
  warlock: { traits: t(0, -1, 1, 1, 2, 0), fromBook: false },
  witch: { traits: t(0, -1, 0, 1, 1, 2), fromBook: false },
}

/** Prima frase della descrizione, per le schede di scelta. */
export const firstSentence = (s: string) => (s.match(/^.*?[.!?](\s|$)/)?.[0] ?? s).trim()
