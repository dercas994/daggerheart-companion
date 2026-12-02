/**
 * The Wildsea: nomi della scheda (dall'edizione italiana) e regole meccaniche di base.
 * I testi lunghi del manuale (aspetti, pacchetti di creazione, moduli della nave)
 * stanno nella tabella privata game_content, non in questo repository.
 */
import type { Character, Roll } from './types'

export type WsGame = 'daggerheart' | 'wildsea' | 'totem' | 'kob'

export const EDGES = [
  { id: 'acume', name: 'Acume', hint: 'logica, arguzia, pianificazione' },
  { id: 'ferocia', name: 'Ferocia', hint: 'aggressività, passione, brama di distruzione' },
  { id: 'grazia', name: 'Grazia', hint: 'eleganza, precisione, agilità' },
  { id: 'istinto', name: 'Istinto', hint: 'percezione, intuizione, riflessi' },
  { id: 'marea', name: 'Marea', hint: 'esplorazione, apprendimento, conoscenza' },
  { id: 'tempra', name: 'Tempra', hint: 'forza, determinazione, volontà' },
  { id: 'velo', name: 'Velo', hint: 'segretezza, furtività, codici' },
] as const

export const SKILLS = [
  { id: 'addentrarsi', name: 'Addentrarsi', hint: 'esplorare rovine, scassinare, scoprire segreti' },
  { id: 'aggirare', name: 'Aggirare', hint: 'evitare minacce, manipolare' },
  { id: 'armeggiare', name: 'Armeggiare', hint: 'costruire e aggiustare attrezzature' },
  { id: 'cacciare', name: 'Cacciare', hint: 'seguire tracce, armi a distanza, prede in campioni' },
  { id: 'cucinare', name: 'Cucinare', hint: 'piatti, infusi, distillati' },
  { id: 'curare', name: 'Curare', hint: 'ferite, piante, animi di compagni e bestie' },
  { id: 'distruggere', name: 'Distruggere', hint: 'demolire, rotte tra le rovine, esplosivi' },
  { id: 'influenzare', name: 'Influenzare', hint: 'convincere, incitare, minacciare' },
  { id: 'miscelare', name: 'Miscelare', hint: 'pozioni, infusi, analizzare ingredienti' },
  { id: 'ondivagare', name: 'Ondivagare', hint: 'rami, liane, attraversare il fogliame' },
  { id: 'percepire', name: 'Percepire', hint: 'sensi, consapevolezza, empatia' },
  { id: 'raccogliere', name: 'Raccogliere', hint: 'campioni, piante, fenomeni naturali' },
  { id: 'resistere', name: 'Resistere', hint: 'lucidità, parare, restare saldi' },
  { id: 'rovistare', name: 'Rovistare', hint: 'trovare materiali, valutare oggetti' },
  { id: 'sbocciare', name: 'Sbocciare', hint: 'canto, recita, arte, movimento aggraziato' },
  { id: 'scattare', name: 'Scattare', hint: 'arrampicarsi, schivare, saltare' },
  { id: 'studiare', name: 'Studiare', hint: 'carte nautiche, prove, schemi' },
  { id: 'tagliare', name: 'Tagliare', hint: 'aprirsi un varco, combattere con le lame' },
] as const

export const LANGS = [
  { id: 'citrico', name: 'Citrico', hint: 'lingua franca' },
  { id: 'ctonio', name: 'Ctonio', hint: 'l’antica lingua umana' },
  { id: 'saprekk', name: 'Saprekk', hint: 'lingua degli Ektus' },
  { id: 'gaudimm', name: 'Gaudimm', hint: 'lingua dei Gau' },
  { id: 'schiocco', name: 'Schiocco', hint: 'lingua delle Tzelicrae' },
  { id: 'denarico', name: 'Denarico', hint: 'lingua del commercio' },
  { id: 'venatorio', name: 'Venatorio', hint: 'cacciatori e leviatanieri' },
  { id: 'lirico', name: 'Lirico', hint: 'poeti e cantautori' },
  { id: 'tacito', name: 'Tacito', hint: 'lingua dei segni' },
  { id: 'pelagico', name: 'Pelagico', hint: 'bandiere, razzi, lampade' },
  { id: 'anteriore', name: 'Anteriore', hint: 'lingua morta delle rovine' },
] as const

export const LANG_LEVEL = ['', 'Infarinatura', 'Dimestichezza', 'Fluidità']

export const STIRPI = ['Ardente', 'Corazzata', 'Ektus', 'Falenide', 'Gau', 'Ketra', 'Tzelicrae']
export const ORIGINI = ['Ambrato', 'Ancorato', 'Eradicato', 'Esposto', 'Gente delle Strisce', 'Svettante']
export const RUOLI = ['Alchimista', 'Apripista', 'Artigliere', 'Cacciatore', 'Chirurgo', 'Cuoco', 'Draghista', 'Fattorino', 'Filibustiere',
  'Magnetista', 'Mescitore', 'Mesmerista', 'Navigatore', 'Pioniere', 'Smanettone', 'Smantellatore', 'Tempesta']

export type ResKind = 'recupero' | 'campioni' | 'sussurri' | 'carte'
export const RES_KINDS: { id: ResKind; name: string; one: string }[] = [
  { id: 'recupero', name: 'Materiali di recupero', one: 'Materiale di recupero' },
  { id: 'campioni', name: 'Campioni', one: 'Campione' },
  { id: 'sussurri', name: 'Sussurri', one: 'Sussurro' },
  { id: 'carte', name: 'Carte nautiche', one: 'Carta nautica' },
]

export type AspectKind = 'tratto' | 'attrezzatura' | 'famiglio'
export const ASPECT_KIND: Record<AspectKind, string> = { tratto: 'Tratto', attrezzatura: 'Attrezzatura', famiglio: 'Famiglio' }
export type TempKind = 'bonus' | 'ferita' | 'progetto' | 'altro'
export const TEMP_KIND: Record<TempKind, string> = { bonus: 'Bonus', ferita: 'Ferita', progetto: 'Progetto', altro: 'Altro' }

/** Casella di un tracciato: 0 libera, 1 segnata (/), 2 bruciata (X). */
export type Box = 0 | 1 | 2

export interface WsAspect { id: string; name: string; kind: AspectKind; track: Box[]; details: string }
export interface WsTemp { id: string; name: string; kind: TempKind; track: Box[]; details: string }
export interface WsResource { id: string; name: string; tag?: string }
export interface WsMilestone { id: string; text: string; major: boolean; used: boolean }
export interface WsMire { text: string; track: Box[] }

export interface WsSheet {
  game: 'wildsea'
  pronouns?: string
  stirpe?: string
  origine?: string
  ruolo?: string
  notes?: string
  accent?: string
  accent2?: string
  portrait_url?: string
  /** novellino o lupo di selva */
  start?: 'novellino' | 'lupo'
  edges: string[]
  skills: Record<string, number>
  langs: Record<string, number>
  aspects: WsAspect[]
  temps: WsTemp[]
  res: Record<ResKind, WsResource[]>
  drives: string[]
  mires: WsMire[]
  milestones: WsMilestone[]
}

export const newId = () => Math.random().toString(36).slice(2, 10)

/** Scheda Wildsea normalizzata (campi mancanti riempiti). */
export function ws(c: Pick<Character, 'data'>): WsSheet {
  const d = (c.data ?? {}) as unknown as Partial<WsSheet>
  return {
    ...d,
    game: 'wildsea',
    edges: d.edges ?? [],
    skills: d.skills ?? {},
    langs: d.langs ?? {},
    aspects: d.aspects ?? [],
    temps: d.temps ?? [],
    res: { recupero: [], campioni: [], sussurri: [], carte: [], ...(d.res ?? {}) },
    drives: d.drives ?? ['', '', ''],
    mires: d.mires ?? [0, 1, 2].map(() => ({ text: '', track: [0, 0] as Box[] })),
    milestones: d.milestones ?? [],
  }
}

export const isWs = (c: Pick<Character, 'data'> | undefined | null) => (c?.data as { game?: string } | undefined)?.game === 'wildsea'

export const blankSheet = (): WsSheet => ws({ data: {} as Character['data'] })

export const nextBox = (b: Box): Box => (b === 0 ? 1 : b === 1 ? 2 : 0)
export const marks = (t: Box[]) => t.filter(b => b > 0).length
export const free = (t: Box[]) => t.filter(b => b === 0).length

/** Segna il primo libero con /, oppure ripulisce l'ultimo segnato (non quelli bruciati). */
export function markOne(t: Box[]): Box[] {
  const i = t.indexOf(0)
  if (i < 0) return t
  const c = t.slice(); c[i] = 1; return c
}
export function clearOne(t: Box[]): Box[] {
  const i = t.lastIndexOf(1)
  if (i < 0) return t
  const c = t.slice(); c[i] = 0; return c
}
export const sizeTrack = (t: Box[], n: number): Box[] => (n <= t.length ? t.slice(0, n) : [...t, ...Array(n - t.length).fill(0)])

/* ------------------------------------------------------------------ tiri */

export type PoolResult = 'trionfo' | 'conflitto' | 'disastro'
export interface PoolDice { pool: number[]; cut: number; kept: number[]; result: PoolResult; twist: boolean; type: string }
export const poolOf = (r: Roll) => (r.kind === 'pool' ? (r.dice as unknown as PoolDice) : null)

export const RESULT_TITLE: Record<PoolResult, string> = { trionfo: 'Trionfo', conflitto: 'Conflitto', disastro: 'Disastro' }

export const ROLL_TYPES = [
  { id: 'azione', name: 'Azione' },
  { id: 'attacco', name: 'Attacco' },
  { id: 'difesa', name: 'Difesa' },
  { id: 'acquisizione', name: 'Acquisizione' },
  { id: 'creazione', name: 'Creazione' },
  { id: 'riposo', name: 'Riposo' },
  { id: 'nave', name: 'Tracciato base' },
] as const
export type RollType = typeof ROLL_TYPES[number]['id']

/** Cosa significa l'esito, per tipo di tiro (riassunto del manuale). */
export const RESULT_MEANING: Record<RollType, Record<PoolResult | 'svolta', string>> = {
  azione: {
    trionfo: 'Successo pieno, nessun inconveniente.',
    conflitto: 'Ci riesci, ma con un inconveniente.',
    disastro: 'Fallisci e la situazione si complica.',
    svolta: 'Svolta: un piccolo imprevisto, suggerito dal tavolo. La Lucciola ha l’ultima parola.',
  },
  attacco: {
    trionfo: 'Colpo potente: infliggi danni e forse un effetto.',
    conflitto: 'Infliggi danni, ma potresti subirne o perdere terreno.',
    disastro: 'Mancato o senza danni, e subisci un danno o un effetto.',
    svolta: 'Svolta o critico: effetto inatteso, impatto aumentato.',
  },
  difesa: {
    trionfo: 'Eviti del tutto la minaccia.',
    conflitto: 'Eviti il peggio, ma subisci un danno o un effetto.',
    disastro: 'Subisci il danno, forse un effetto, o perdi una risorsa.',
    svolta: 'Svolta o contrattacco: puoi colpire chi ti attacca, se è a portata.',
  },
  acquisizione: {
    trionfo: 'Una risorsa integra e incontaminata.',
    conflitto: 'Una risorsa con un’etichetta negativa.',
    disastro: 'Niente, o la risorsa si rovina mentre la prendi.',
    svolta: 'Una risorsa con un’etichetta unica o positiva.',
  },
  creazione: {
    trionfo: 'Un aspetto temporaneo da 2 caselle legato alle risorse usate.',
    conflitto: 'Aspetto temporaneo da 2 caselle, ma con un difetto o non proprio quello che volevi.',
    disastro: 'Una curiosità senza alcun bonus.',
    svolta: 'In più, un piccolo bonus inatteso.',
  },
  riposo: {
    trionfo: 'Ripulisci due caselle (aspetto, nave o fardello) o togli due caselle da una ferita.',
    conflitto: 'Ripulisci una casella o togli una casella da una ferita.',
    disastro: 'Segni una casella in più, o una ferita cresce di una casella.',
    svolta: 'Non consumi la risorsa usata per riposare.',
  },
  nave: {
    trionfo: 'Superate l’ostacolo senza danni.',
    conflitto: 'Ce la fate, ma la nave subisce un danno al tracciato base.',
    disastro: 'Non lo superate e la nave subisce un danno al tracciato base.',
    svolta: 'Un evento inaspettato si aggiunge al risultato.',
  },
}

export function poolText(r: Roll) {
  const p = poolOf(r)
  if (!p) return `${r.roller_name}: ${r.label}`
  return `${r.roller_name}: ${RESULT_TITLE[p.result]}${p.twist ? ' con svolta' : ''}${r.label ? ` (${r.label})` : ''}`
}

/* ------------------------------------------------------------------ nave */

export const RATINGS = [
  { id: 'armatura', name: 'Armatura', short: 'ARM' },
  { id: 'furtivita', name: 'Furtività', short: 'FUR' },
  { id: 'guarnizioni', name: 'Guarnizioni', short: 'GUA' },
  { id: 'manovrabilita', name: 'Manovrabilità', short: 'MAN' },
  { id: 'rostro', name: 'Rostro', short: 'ROS' },
  { id: 'velocita', name: 'Velocità', short: 'VEL' },
] as const

export const DESIGN_PARTS = [
  { id: 'taglia', name: 'Taglia' },
  { id: 'profilo', name: 'Profilo' },
  { id: 'scafo', name: 'Scafo' },
  { id: 'mordente', name: 'Mordente' },
  { id: 'motore', name: 'Motore' },
] as const

export const MODULE_KINDS = [
  { id: 'funzione', name: 'Funzione' },
  { id: 'aggiuntivo', name: 'Aggiuntivo' },
  { id: 'cabina', name: 'Cabina' },
  { id: 'armamento', name: 'Armamento' },
  { id: 'battistrada', name: 'Battistrada' },
] as const

export type CrewKind = 'ufficiale' | 'squadra' | 'animali'
export const CREW_KIND: Record<CrewKind, string> = { ufficiale: 'Ufficiale', squadra: 'Squadra', animali: 'Animali' }

export interface WsShip {
  name?: string
  ratings: Record<string, Box[]>
  design: Record<string, string>
  /** Scelte del cantiere: design (taglia, profilo, scafo, mordente, motore) con costo e bonus ai tracciati */
  parts: ShipPick[]
  modules: { id: string; kind: string; name: string; details: string; cost?: number; bonus?: Record<string, number> }[]
  crew: { id: string; name: string; kind: CrewKind; details: string; track: Box[]; cost?: number; bonus?: Record<string, number> }[]
  cargo: { id: string; name: string; details: string }[]
  conditions: string
  reputation: { id: string; name: string; value: number }[]
  funds: { used: number; total: number }
  notes: string
}

export interface ShipPick { id: string; cat: string; name: string; details: string; cost: number; bonus: Record<string, number> }

/** Fondi spesi: somma dei costi di design, moduli e ciurma. */
export const spentFunds = (s: WsShip) => [...s.parts, ...s.modules, ...s.crew].reduce((n, x) => n + (x.cost ?? 0), 0)

/** Applica (+1) o toglie (-1) i bonus ai tracciati base: ogni tracciato ha almeno 1 casella. */
export function applyBonus(ratings: Record<string, Box[]>, bonus: Record<string, number> | undefined, sign: 1 | -1) {
  if (!bonus) return ratings
  const out = { ...ratings }
  for (const [k, v] of Object.entries(bonus)) if (out[k]) out[k] = sizeTrack(out[k], Math.max(1, Math.min(8, out[k].length + sign * v)))
  return out
}

export function shipOf(d: Partial<WsShip> | null | undefined): WsShip {
  const x = d ?? {}
  const ratings: Record<string, Box[]> = {}
  for (const r of RATINGS) ratings[r.id] = x.ratings?.[r.id] ?? [0]
  return {
    ...x,
    ratings,
    design: x.design ?? {},
    parts: x.parts ?? [],
    modules: x.modules ?? [],
    crew: x.crew ?? [],
    cargo: x.cargo ?? [],
    conditions: x.conditions ?? '',
    reputation: x.reputation ?? [],
    funds: x.funds ?? { used: 0, total: 0 },
    notes: x.notes ?? '',
  }
}

/** Dadi da tirare su un tracciato base: le caselle non segnate. */
export const ratingDice = (t: Box[]) => free(t)
