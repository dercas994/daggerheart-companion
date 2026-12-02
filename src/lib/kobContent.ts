/**
 * Testi di Kids on Brooms presi dal manuale (tipi, pregi, difetti, domande relazionali, scope,
 * lezioni): stanno nel database privato, caricati dal pacchetto cifrato. Qui solo come leggerli.
 */
import { useEffect, useState } from 'react'
import type { Backend } from './types'
import type { Die, Grado, RelList, Stat } from './kob'

export interface KbType { id: string; name: string; dice: Record<Stat, Die>; grades: Grado[]; traits: string[]; flaws: string[]; questions: [string, string] }
export interface KbTrait { id: string; name: string; text: string }
export interface KbBroom { id: string; name: string; pilot: string; text: string; stat: Stat | null }
export interface KbLesson { id: string; name: string; types: Stat[]; text: string }
export interface KbContent {
  types: KbType[]; traits: KbTrait[]; flaws: string[]; questions: Record<RelList, string[]>
  brooms: KbBroom[]; lessons: KbLesson[]; woods: Partial<Record<Stat, string[]>>; cores: Partial<Record<Stat, string[]>>
}
const EMPTY = (): KbContent => ({ types: [], traits: [], flaws: [], questions: { pos: [], neg: [], unk: [] }, brooms: [], lessons: [], woods: {}, cores: {} })

let cache: KbContent | null = null
let pending: Promise<KbContent> | null = null
export function loadKbContent(be: Backend): Promise<KbContent> {
  if (cache) return Promise.resolve(cache)
  pending ??= be.listGameContent('kob').then(rows => {
    const c = EMPTY()
    for (const r of rows) {
      if (r.kind === 'type') c.types.push({ ...r.data, id: r.id })
      else if (r.kind === 'trait') c.traits.push({ ...r.data, id: r.id })
      else if (r.kind === 'broom') c.brooms.push({ ...r.data, id: r.id })
      else if (r.kind === 'lesson') c.lessons.push({ ...r.data, id: r.id })
      else if (r.kind === 'questions' && (r.id === 'pos' || r.id === 'neg' || r.id === 'unk')) c.questions[r.id as RelList] = r.data.items
      else if (r.kind === 'list' && r.id === 'flaws') c.flaws = r.data.items
      else if (r.kind === 'list' && r.id === 'woods') c.woods = r.data
      else if (r.kind === 'list' && r.id === 'cores') c.cores = r.data
    }
    c.types.sort((a, b) => a.name.localeCompare(b.name, 'it'))
    c.traits.sort((a, b) => a.name.localeCompare(b.name, 'it'))
    if (c.types.length) cache = c
    return c
  }).finally(() => { pending = null })
  return pending
}
export function useKbContent(be: Backend) {
  const [c, setC] = useState<KbContent | null>(cache)
  useEffect(() => { if (!cache) loadKbContent(be).then(setC).catch(() => setC(EMPTY())) }, [be])
  return c
}
export const traitText = (c: KbContent | null, name: string) => c?.traits.find(t => t.name === name || (name.endsWith('…') && t.name === name))?.text
