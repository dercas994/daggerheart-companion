import { useEffect, useState } from 'react'
import type { Backend } from './types'
import type { AspectKind, ResKind } from './wildsea'

/** Contenuti del manuale di The Wildsea, letti dalla tabella privata game_content. */
export interface BgAspect { name: string; kind: AspectKind; size: number; text: string }
export interface Background {
  id: string; name: string; kind: 'stirpe' | 'origine' | 'ruolo'; tagline: string; desc: string; page: number
  aspects: BgAspect[]
  quick: { edges: string[]; skills: string[]; langs: string[]; res: Record<ResKind, string[]>; drives: string[]; mires: string[] }
}
export type ShipCat = 'taglia' | 'profilo' | 'scafo' | 'mordente' | 'motore' | 'funzione' | 'aggiuntivo' | 'cabina' | 'armamento' | 'battistrada' | 'ufficiale' | 'squadra' | 'animali'
export interface ShipPart { id: string; cat: ShipCat; name: string; cost: number; desc: string; bullets: string[]; bonus: Record<string, number>; track: string | null }
export interface Named { name: string; text: string }
export interface Hazard {
  id: string; name: string; size: string; subtitle: string; page: number; intro: string
  drives: Named[]; presence: Named[]; res: Record<ResKind, string[]>; aspects: Named[]; quirks: Named[]
}
export interface StratumPlace { name: string; text: string; res: Partial<Record<ResKind | 'carichi', string[]>> }
export interface Stratum {
  id: string; name: string; order: number; page: number; intro: string
  hooks: string[]; encounters: string[]
  describe: { mood: 'pacifico' | 'conflittuale'; intro: string; senses: Named[] }[]
  places: StratumPlace[]; tracks: Named[]
}
export interface WsContent { bg: Background[]; ship: ShipPart[]; hazards: Hazard[]; strata: Stratum[] }

let cache: WsContent | null = null
let pending: Promise<WsContent> | null = null

export function loadWsContent(be: Backend): Promise<WsContent> {
  if (cache) return Promise.resolve(cache)
  pending ??= be.listGameContent('wildsea').then(rows => {
    const c: WsContent = { bg: [], ship: [], hazards: [], strata: [] }
    for (const r of rows) {
      if (r.kind === 'bg') c.bg.push({ ...r.data, id: r.id })
      else if (r.kind === 'ship') c.ship.push({ ...r.data, id: r.id })
      else if (r.kind === 'hazard') c.hazards.push({ ...r.data, id: r.id })
      else if (r.kind === 'stratum') c.strata.push({ ...r.data, id: r.id })
    }
    c.hazards.sort((a, b) => a.name.localeCompare(b.name, 'it'))
    c.strata.sort((a, b) => a.order - b.order)
    cache = c
    return c
  }).finally(() => { pending = null })
  return pending
}

export function useWsContent(be: Backend) {
  const [c, setC] = useState<WsContent | null>(cache)
  useEffect(() => { if (!cache) loadWsContent(be).then(setC).catch(() => setC({ bg: [], ship: [], hazards: [], strata: [] })) }, [be])
  return c
}

export const bgByName = (c: WsContent | null, name?: string) => (name ? c?.bg.find(b => b.name.toLowerCase() === name.toLowerCase()) : undefined)

/** Tutte le risorse nominate nel manuale (pacchetti e pericoli), per categoria: per inventare bottini al volo. */
export function resourcePool(c: WsContent): Record<ResKind, string[]> {
  const pool: Record<ResKind, Set<string>> = { recupero: new Set(), campioni: new Set(), sussurri: new Set(), carte: new Set() }
  const add = (r: Partial<Record<ResKind, string[]>>) => (Object.keys(pool) as ResKind[]).forEach(k => r[k]?.forEach(x => pool[k].add(x)))
  c.bg.forEach(b => add(b.quick.res))
  c.hazards.forEach(h => add(h.res))
  return Object.fromEntries((Object.keys(pool) as ResKind[]).map(k => [k, [...pool[k]]])) as Record<ResKind, string[]>
}
