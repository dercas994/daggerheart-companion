/**
 * Kids on Brooms: caratteristiche, gradi, prove, magia e relazioni.
 * Meccaniche e riassunti con parole nostre; i testi del manuale (tipi, pregi, domande,
 * scope) stanno nel pacchetto privato dei contenuti (vedi kobContent.ts).
 */
import { useEffect, useState } from 'react'
import { useApp } from '../App'
import type { Character, Roll } from './types'

export type Stat = 'mente' | 'corpo' | 'lotta' | 'fuga' | 'simpatia' | 'grinta'
export const STATS: { id: Stat; name: string; what: string; magic: string }[] = [
  { id: 'mente', name: 'Mente', what: 'intelligenza, studio, risolvere problemi', magic: 'rivelare il nascosto, capire il misterioso, guardare lontano nello spazio o nel tempo' },
  { id: 'corpo', name: 'Corpo', what: 'forza bruta, resistenza fisica, presenza', magic: 'spostare oggetti, proteggere, bloccare porte, immobilizzare' },
  { id: 'lotta', name: 'Lotta', what: 'combattere con qualsiasi arma o tecnica', magic: 'attaccare, spezzare maledizioni, togliere di mezzo ostacoli' },
  { id: 'fuga', name: 'Fuga', what: 'velocità, sfuggire ai guai (anche a parole)', magic: 'nascondersi, evitare danni, volare, spostarsi con la magia' },
  { id: 'simpatia', name: 'Simpatia', what: 'capire le persone, parlare, convincere', magic: 'influenzare i pensieri, illusioni, cambiare aspetto' },
  { id: 'grinta', name: 'Grinta', what: 'non crollare, restare lucidi, furbizia', magic: 'proteggere qualcuno, disperdere magie, guarire' },
]
export const statName = (s?: string) => STATS.find(x => x.id === s)?.name ?? ''

export type Die = 4 | 6 | 8 | 10 | 12 | 20
export const DICE: Die[] = [20, 12, 10, 8, 6, 4]
export const DIE_WORD: Record<Die, string> = { 20: 'Straordinario', 12: 'Ottimo', 10: 'Buono', 8: 'Mediocre', 6: 'Scarso', 4: 'Pessimo' }

export type Grado = 'inferiore' | 'superiore' | 'universitario'
export const GRADI: { id: Grado; name: string; age: string; bonus: Stat[]; free: string; freeNote: string }[] = [
  { id: 'inferiore', name: 'Grado Inferiore', age: 'fino a 14 anni', bonus: ['simpatia', 'fuga'], free: 'Innocente', freeNote: 'Pregio Innocente gratis. +1 alle prove di Simpatia e Fuga.' },
  { id: 'superiore', name: 'Grado Superiore', age: 'dai 15 ai 20 anni', bonus: ['corpo', 'lotta'], free: 'Preparato in…', freeNote: 'Pregio “Preparato in…” gratis, per un tipo di magia. +1 alle prove di Corpo e Lotta.' },
  { id: 'universitario', name: 'Grado Universitario', age: 'dai 21 anni in su', bonus: ['mente', 'grinta'], free: 'Competente in…', freeNote: 'Pregio “Competente in…” gratis, per un tipo di magia. +1 alle prove di Mente e Grinta.' },
]
export const grado = (g?: string) => GRADI.find(x => x.id === g)

/* ------------------------------------------------------------------ difficoltà */
export const DIFFICOLTA = [
  { min: 20, label: '20+', text: 'Impresa da leggenda: quasi impossibile.' },
  { min: 17, label: '17-19', text: 'Incredibile: fallire è quasi certo.' },
  { min: 13, label: '13-16', text: 'Straordinaria, ma possibile per chi è davvero bravo.' },
  { min: 10, label: '10-12', text: 'Impressionante, ma alla portata di chi è competente.' },
  { min: 7, label: '7-9', text: 'Sicura per chi è molto bravo, non per gli altri.' },
  { min: 3, label: '3-6', text: 'Ci riescono quasi tutti.' },
  { min: 1, label: '1-2', text: 'Riesce, salvo casi estremi.' },
]

/** Calcolo della difficoltà di un incantesimo: si sommano le quattro voci. */
export const SPELL = {
  intensita: [{ v: 1, name: 'Naturale', hint: 'può succedere da sé' }, { v: 3, name: 'Innaturale', hint: 'possibile, ma non da sé' }, { v: 5, name: 'Altera la realtà', hint: 'piega le leggi del mondo' }, { v: 7, name: 'Infrange la realtà', hint: 'le spezza' }],
  raggio: [{ v: 1, name: 'Minuscolo', hint: 'grande come un libro' }, { v: 3, name: 'Piccolo', hint: 'fino a una persona' }, { v: 5, name: 'Grande', hint: 'più di una persona, meno di un’aula' }, { v: 7, name: 'Enorme', hint: 'un’aula o più' }],
  durata: [{ v: 0, name: 'Istantaneo', hint: '' }, { v: 1, name: 'Qualche minuto', hint: '' }, { v: 2, name: 'Un’ora', hint: '' }, { v: 3, name: 'Un giorno', hint: '' }, { v: 4, name: 'Una settimana', hint: '' }, { v: 6, name: 'Permanente', hint: '' }],
  esperienza: [{ v: 0, name: 'Padronanza', hint: 'lanciato molte volte' }, { v: 1, name: 'Uso occasionale', hint: 'qualche volta' }, { v: 3, name: 'Seconda mano', hint: 'visto fare o letto' }, { v: 5, name: 'Nessuna', hint: 'mai visto né letto' }],
} as const
export type SpellPick = { intensita: number; raggio: number; durata: number; esperienza: number }
export const spellDifficulty = (p: SpellPick) => SPELL.intensita[p.intensita].v + SPELL.raggio[p.raggio].v + SPELL.durata[p.durata].v + SPELL.esperienza[p.esperienza].v

/** Come raccontare l'esito: chi narra e quanto pesa, in base allo scarto. */
export function outcomeText(margin: number, magic: boolean): string {
  if (magic) {
    if (margin >= 5) return 'Incantesimo perfetto: sembra non costargli fatica.'
    if (margin >= 1) return 'Funziona, con un po’ di sforzo visibile.'
    if (margin === 0) return 'Funziona per un soffio, non proprio pulito.'
    if (margin >= -4) return 'Non succede niente. Racconta il master.'
    if (margin >= -9) return 'Fallisce con un piccolo scoppio di magia, innocuo e un po’ imbarazzante.'
    if (margin >= -14) return 'Scoppio pericoloso: forse colpisce il bersaglio sbagliato. Racconta il master.'
    return 'Fallimento disastroso: cambierà il corso della partita.'
  }
  if (margin >= 10) return 'Facilissimo: magari con una sorpresa positiva. Racconti tu.'
  if (margin >= 5) return 'Riuscita brillante, con qualche piccolo beneficio. Racconti tu.'
  if (margin >= 1) return 'Riesce, senza fronzoli. Racconti tu.'
  if (margin === 0) return 'Riesce per il rotto della cuffia.'
  if (margin >= -4) return 'Fallisce di poco: conseguenze minime. Racconta il master.'
  if (margin >= -9) return 'Fallimento serio, con guai immediati ma affrontabili.'
  if (margin >= -14) return 'Fallimento grave, che pesa sull’avventura.'
  return 'Disastro, con conseguenze anche a lungo termine.'
}

/** Esito di uno scontro: differenza tra attacco e difesa. */
export const FERITE = [
  { min: -99, max: 0, name: 'Illeso', text: 'Il colpo non va a segno o non conta. Racconta il difensore.' },
  { min: 1, max: 3, name: 'Di striscio', text: 'Ferito solo per un momento. L’attaccante descrive, il difensore racconta come limita il danno.' },
  { min: 4, max: 6, name: 'Ferito', text: 'Ferita seria: servono cure presto. Il difensore descrive la reazione, l’attaccante come attenua appena il danno.' },
  { min: 7, max: 9, name: 'Grave', text: 'Colpito in pieno: infermeria subito, ossa rotte, svenimento. L’attaccante può cambiare la reazione del difensore.' },
  { min: 10, max: 999, name: 'Fuori combattimento', text: 'Morto o quasi. Narra tutto l’attaccante (se il difensore si sacrifica per gli altri, racconta lui come li aiuta).' },
]

/* ------------------------------------------------------------------ scheda */
export interface KbSheet {
  game: 'kob'
  tipo?: string
  dice: Partial<Record<Stat, Die>>
  grado?: Grado
  /** pregi: nome, più il dettaglio per quelli “in…” (es. tipo di magia o abilità) */
  pregi: { name: string; detail?: string; free?: boolean }[]
  difetti: string[]
  pronomi?: string
  eta?: string
  descrizione?: string
  paura?: string
  /** penalità della paura quando la si sta affrontando: 0 = non in scena */
  pauraOra?: number
  motivazione?: string
  borsa?: string
  famiglio?: string
  bacchetta?: { legno?: string; legnoStat?: Stat; nucleo?: string; nucleoStat?: Stat }
  scopa?: { marca?: string; nome?: string; aspetto?: string }
  lezione?: string
  persona?: string
  risposte?: string[]
  tokens: number
  note?: string
  accent?: string
  accent2?: string
  portrait_url?: string
}
export function kb(c: Pick<Character, 'data'>): KbSheet {
  const d = (c.data ?? {}) as unknown as Partial<KbSheet>
  return { ...d, game: 'kob', dice: d.dice ?? {}, pregi: d.pregi ?? [], difetti: d.difetti ?? [], tokens: d.tokens ?? 3, risposte: d.risposte ?? ['', ''] }
}

/** Bonus del grado per una caratteristica (vale per prove e magia). */
export const gradeBonus = (s: KbSheet, stat: Stat) => (grado(s.grado)?.bonus.includes(stat) ? 1 : 0)
/** Bonus della bacchetta per un tipo di magia (legno e nucleo, +1 ciascuno). */
export const wandBonus = (s: KbSheet, stat: Stat) => (s.bacchetta?.legnoStat === stat ? 1 : 0) + (s.bacchetta?.nucleoStat === stat ? 1 : 0)
/** Bonus dei pregi di magia: Maestro +5, Competente +3, Preparato +1 (non si sommano). */
export function magicTraitBonus(s: KbSheet, stat: Stat) {
  const has = (n: string) => s.pregi.some(p => p.name.startsWith(n) && (p.detail ?? '').toLowerCase() === stat)
  return has('Maestro') ? 5 : has('Competente') ? 3 : has('Preparato in') ? 1 : 0
}
export const hasTrait = (s: KbSheet, name: string) => s.pregi.some(p => p.name === name || p.name.startsWith(name))

/* ------------------------------------------------------------------ tiri */
export interface KobDice {
  sides: Die; rolls: number[]; half: boolean; magic: number | null; bonus: number; tokens: number; token_value: number; help: number; penalty: number
  target: number | null; success: boolean | null; margin: number | null; stat: Stat | ''; mode: 'pensata' | 'avventata'; lucky: boolean; gain: number
}
export const kobOf = (r: Roll) => (r.kind === 'kob' ? (r.dice as unknown as KobDice) : null)
export function kobText(r: Roll) {
  const k = kobOf(r)
  if (!k) return r.label
  const what = r.label || (k.stat ? statName(k.stat) : `d${k.sides}`)
  return `${r.roller_name}, ${what}: ${r.total}${k.success == null ? '' : k.success ? ' (riuscita)' : ' (fallita)'}`
}

/** Tiro fatto in locale (demo e prove): stesse regole della funzione nel database. */
export function rollKobLocal(req: { sides: Die; target: number | null; half?: boolean; magic?: boolean; bonus?: number; tokens?: number; tokenValue?: number; help?: number; penalty?: number; stat?: Stat | ''; mode?: string; gain?: number }, rnd = Math.random) {
  const d = (n: number) => 1 + Math.floor(rnd() * n)
  let rolls: number[]
  if (req.half) rolls = [req.sides / 2]
  else {
    rolls = [d(req.sides)]
    let base = rolls[0], v = rolls[0]
    while (v === req.sides && req.target != null && base < req.target) { v = d(req.sides); rolls.push(v); base += v }
  }
  const magic = req.magic ? d(4) : null
  const total = rolls.reduce((a, b) => a + b, 0) + (magic ?? 0) + (req.bonus ?? 0) + (req.tokens ?? 0) * (req.tokenValue ?? 1) + (req.help ?? 0) - (req.penalty ?? 0)
  const success = req.target == null ? null : total >= req.target
  const dice: KobDice = {
    sides: req.sides, rolls, half: !!req.half, magic, bonus: req.bonus ?? 0, tokens: req.tokens ?? 0, token_value: req.tokenValue ?? 1, help: req.help ?? 0, penalty: req.penalty ?? 0,
    target: req.target, success, margin: req.target == null ? null : total - req.target, stat: req.stat ?? '', mode: (req.mode as KobDice['mode']) ?? 'avventata', lucky: rolls.length > 1,
    gain: success === false ? (req.gain ?? 1) : 0,
  }
  return { total, dice }
}

/* ------------------------------------------------------------------ la scuola (creazione condivisa) */
export interface KobEntry { id: string; campaign_id: string; kind: string; slot: string; text: string; data: Record<string, unknown>; author_id: string | null; created_at: string; updated_at: string }

/** Le domande sulla scuola, da dividere tra i giocatori. */
export const SCHOOL_QS: { slot: string; q: string; multi?: boolean; ph: string; parts?: [string, string]; join?: string }[] = [
  { slot: 'nome', q: 'La nostra scuola si chiama…', ph: 'Accademia di Pietracorvo' },
  { slot: 'luogo', q: 'La nostra scuola si trova…', ph: 'su un’isola nella nebbia del lago di Como. Poi parlatene: cosa vuol dire per i rapporti col mondo fuori?' },
  { slot: 'preside', q: 'Chi dirige la scuola si chiama… ed è celebre per…', ph: '', parts: ['Prof.ssa Ottavia Brunelli', 'aver battuto un drago a scacchi'], join: 'celebre per' },
  { slot: 'passatempo', q: 'Il passatempo preferito è una combinazione magica di… e…', ph: '', parts: ['bocce', 'corse di scope'], join: 'e' },
  { slot: 'luoghi', q: 'Un punto di riferimento importante della scuola è…', multi: true, ph: 'la torre dell’orologio che va all’indietro' },
  { slot: 'lezioni', q: 'Una delle lezioni più insolite è…', multi: true, ph: 'Cucina dei Funghi Parlanti' },
]
export const TONI = [
  { id: 'serio', name: 'Serio' },
  { id: 'mezzo', name: 'Via di mezzo' },
  { id: 'scherzoso', name: 'Scherzoso' },
]
export const INTOLLERANZE = ['Razzismo', 'Sessismo', 'Omofobia e transfobia', 'Abilismo', 'Classismo', 'Oppressione fantasy (contro fate, creature, magia vietata)']
export const LIVELLI_INT = [
  { id: 'no', name: 'Non esiste', text: 'Nel nostro mondo non c’è proprio.' },
  { id: 'meno', name: 'C’è, ma non conta', text: 'Esiste, ma la scuola non la tollera e nella storia pesa poco.' },
  { id: 'come', name: 'Come nella realtà', text: 'C’è come nel mondo vero: decidete se anche i personaggi hanno pregiudizi da superare.' },
  { id: 'peggio', name: 'Peggio che nella realtà', text: 'È peggio: i personaggi passeranno molto tempo a ribellarsi al sistema.' },
]

export type RelList = 'pos' | 'neg' | 'unk'
export const REL_LIST: Record<RelList, string> = { pos: 'Positiva', neg: 'Negativa', unk: 'Non vi conoscete' }
export type RelMode = 'rapida' | 'parziale' | 'completa'
export const REL_MODES: { id: RelMode; name: string; time: string; text: string }[] = [
  { id: 'rapida', name: 'Avvio rapido', time: '2 minuti a testa', text: 'Ognuno risponde a una domanda sul personaggio alla sua sinistra.' },
  { id: 'parziale', name: 'Versione parziale', time: '5 minuti a testa', text: 'Una domanda su ogni altro personaggio. Consigliata per una serata sola.' },
  { id: 'completa', name: 'Versione completa', time: '8 minuti a testa', text: 'Due domande (una positiva, una negativa) su chi conosci, una su chi non conosci. Per le campagne lunghe.' },
]

/** Voci della creazione condivisa di una campagna, aggiornate in diretta. */
export function useKobEntries(campaignId: string) {
  const { be } = useApp()
  const [items, setItems] = useState<KobEntry[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true, t: ReturnType<typeof setTimeout> | undefined
    const load = () => be.listKobEntries(campaignId).then(x => { if (alive) { setItems(x); setLoading(false) } }).catch(() => alive && setLoading(false))
    load()
    const unsub = be.subscribe(campaignId, { onKob: () => { clearTimeout(t); t = setTimeout(load, 200) } })
    const vis = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', vis)
    return () => { alive = false; unsub(); clearTimeout(t); document.removeEventListener('visibilitychange', vis) }
  }, [be, campaignId])
  return { items, setItems, loading }
}

/** I pregi che chiedono un dettaglio: un tipo di magia oppure un'abilità scritta a mano. */
export const traitNeeds = (name: string): 'stat' | 'text' | null => (/^(Preparato in|Competente in|Maestro in)/.test(name) ? 'stat' : /^Esperto di/.test(name) ? 'text' : null)
export const traitLabel = (p: { name: string; detail?: string }) => {
  const need = traitNeeds(p.name)
  if (!need || !p.detail) return p.name
  return p.name.replace('…', '').replace('...', '').trim() + ' ' + (need === 'stat' ? statName(p.detail) : p.detail)
}
/** Il pregio gratuito del grado. */
export function gradeTrait(g: Grado | undefined, stat?: Stat): KbSheet['pregi'][number] | null {
  if (g === 'inferiore') return { name: 'Innocente', free: true }
  if (g === 'superiore') return { name: 'Preparato in…', detail: stat, free: true }
  if (g === 'universitario') return { name: 'Competente in…', detail: stat, free: true }
  return null
}
