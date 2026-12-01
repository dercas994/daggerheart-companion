/**
 * Totem: archetipi dei Cercatori, Totem degli Spiriti, Scenari e Fasi.
 * Riassunti con parole nostre: per i dettagli fa fede il manuale.
 */
import type { Character, Roll } from './types'

export type ArchetipoId = 'martire' | 'veterano' | 'poeta' | 'esorcista' | 'medium'
export const ARCHETIPI: { id: ArchetipoId; name: string; who: string; power: string; when: string }[] = [
  { id: 'martire', name: 'Martire', who: 'Si sacrifica per gli altri: soccorritori, genitori, religiosi, volontari.', power: 'Può prendere su di sé il Trauma di un Cercatore nello stesso Spazio Rivelato, anche nel momento in cui viene assegnato.', when: 'Quando vuoi, entro i suoi 3 Traumi' },
  { id: 'veterano', name: 'Veterano', who: 'Reduce da esperienze terribili, con nervi e corpo temprati.', power: 'Sopporta un Trauma in più: 4 invece di 3.', when: 'Sempre' },
  { id: 'poeta', name: 'Poeta', who: 'Eloquente o artista, sa dare coraggio agli altri.', power: 'Dopo una Prova fallita può rilanciare la Moneta, o farla rilanciare a un Cercatore nel suo stesso Spazio Rivelato.', when: 'Una volta per Fase' },
  { id: 'esorcista', name: 'Esorcista', who: 'Ha imparato a scacciare le presenze: per fede, dono o scienza.', power: 'Fa una Prova per creare uno Spazio Sicuro dove gli Spiriti non possono agire. Si crea comunque, ma se fallisce subisce un Trauma. Per tenerlo serve una Prova a ogni round: se fallisce si dissolve e tutti dentro subiscono un Trauma.', when: 'Una volta per avventura' },
  { id: 'medium', name: 'Medium', who: 'Ha un legame innato con l’aldilà: sensitivi, sciamani, chi è tornato dalla soglia.', power: 'Fa una Prova per interrogare uno Spirito. Se riesce, lo Spirito risponde il vero; se fallisce, subisce un Trauma e la risposta la decide il master.', when: 'Una volta per Fase' },
]
export const archetipo = (id?: string) => ARCHETIPI.find(a => a.id === id)

export type Freq = 'sempre' | 'fase' | 'avventura'
export const FREQ_LABEL: Record<Freq, string> = { sempre: 'Quando vuole', fase: 'Una volta per Fase', avventura: 'Una volta per avventura' }
export interface TotemPower { id: string; name: string; freq: Freq; text: string }
export interface TotemDef { id: string; name: string; nature: string; knots: string; powers: TotemPower[] }

export const TOTEMS: TotemDef[] = [
  {
    id: 'lupo', name: 'Il Lupo', nature: 'Spiriti territoriali e aggressivi che difendono i loro spazi e i loro segreti, da soli o in branco. Senza un luogo diventano una maledizione che bracca la preda.',
    knots: 'Legami di sangue: morti violente, tragedie, istinti selvaggi mai placati. Soldati che combattono ancora, assassini assetati, anime che proteggono resti cari.',
    powers: [
      { id: 'carne', name: 'Martirio della carne', freq: 'sempre', text: 'Con un Trauma può ferire fisicamente i Cercatori.' },
      { id: 'richiamo', name: 'Richiamo ultraterreno', freq: 'fase', text: 'Richiama e comanda presenze simili che condividono i suoi Nodi.' },
      { id: 'malocchio', name: 'Malocchio', freq: 'avventura', text: 'Ribalta la Moneta di un Cercatore: la Prova fallisce.' },
    ],
  },
  {
    id: 'corvo', name: 'Il Corvo', nature: 'Entità sfuggenti legate a una catastrofe in arrivo, da sole o in stormo. Mandano avvertimenti che spesso vengono presi per maledizioni.',
    knots: 'Intenzioni altruiste: la prima vittima di una serie che vuole salvare le prossime, dispersi, custodi caduti nel trattenere un male antico.',
    powers: [
      { id: 'visioni', name: 'Visioni di morte', freq: 'sempre', text: 'Con una Prova fallita o un Trauma mostra a uno o più Cercatori un possibile futuro fatale.' },
      { id: 'piume', name: 'Tappeto di piume', freq: 'fase', text: 'Lascia tracce fisiche che guidano verso un Nodo.' },
      { id: 'ali', name: 'Ali di libertà', freq: 'avventura', text: 'Quando si scioglie un Nodo, porta i Cercatori di uno Spazio Rivelato fuori dal Luogo Infestato.' },
    ],
  },
  {
    id: 'gatto', name: 'Il Gatto', nature: 'Spiriti beffardi che tormentano i vivi per noia, soprattutto in casa. Rumorosi, senza misura, quasi mai in gruppo: non condividono i loro giocattoli.',
    knots: 'Sadismo, vendetta, invidia: inquisitori interrotti, traditi, chi vuole togliere agli altri la felicità che gli è stata negata.',
    powers: [
      { id: 'telecinesi', name: 'Telecinesi', freq: 'sempre', text: 'Black-out, incendi, oggetti che si muovono. Una volta per avventura, con una Prova fallita o un Trauma, anche su un Cercatore.' },
      { id: 'voce', name: 'Richiamo ingannevole', freq: 'fase', text: 'Imita la voce di un Cercatore o di una persona cara.' },
      { id: 'trappola', name: 'Trappola per topi', freq: 'avventura', text: 'Quando si scioglie un Nodo, chiude dei Cercatori in uno spazio illusorio: hanno 3 turni per uscire, altrimenti subiscono un Trauma.' },
    ],
  },
  {
    id: 'falena', name: 'La Falena', nature: 'Anime innocenti spezzate, prigioniere del proprio dolore. Spesso non sanno di essere morte e rivivono la loro fine, diventando violente. In gruppo diventano una mente sola.',
    knots: 'Le loro manifestazioni sono un grido d’aiuto: vittime nascoste dal carnefice, suicidi nel dubbio, tragedie collettive.',
    powers: [
      { id: 'frammenti', name: 'Frammenti del passato', freq: 'sempre', text: 'Con una Prova riuscita manda ai Cercatori immagini e sensazioni legate ai Nodi.' },
      { id: 'assassini', name: 'Presenze assassine', freq: 'fase', text: 'Evoca i suoi carnefici, che attaccano i Cercatori per al massimo 3 turni.' },
      { id: 'transfert', name: 'Transfert benefico', freq: 'avventura', text: 'Quando si scioglie un Nodo, toglie un Trauma a un Cercatore.' },
    ],
  },
  {
    id: 'capro', name: 'Il Capro', nature: 'Esseri subdoli, spesso sovrumani, affamati di nutrimento spirituale. Infestano il punto d’ingresso, poi si legano a una vittima.',
    knots: 'La brama che li muove, la vittima scelta e la soglia da chiudere. Parassiti psichici in cerca di un corpo, o demoni che vogliono medium, anime pure, burattini.',
    powers: [
      { id: 'riflesso', name: 'Riflesso inquietante', freq: 'avventura', text: 'Appare nelle superfici riflettenti con qualsiasi aspetto. Con un Trauma intrappola un Cercatore nel riflesso per 1 turno e lo fa riapparire da solo in un altro Spazio.' },
      { id: 'possessione', name: 'Possessione demoniaca', freq: 'fase', text: 'Con una Prova fallita o un Trauma possiede uno o più Cercatori per 1 turno. Per non ferire sé o gli altri, la vittima può tentare una Prova.' },
      { id: 'incubo', name: 'Incubo a occhi aperti', freq: 'sempre', text: 'Quando si scioglie un Nodo, altera le percezioni dei Cercatori per al massimo 3 round.' },
    ],
  },
]
export const totem = (id?: string) => TOTEMS.find(t => t.id === id)

export const SCENARI = [
  { id: 'case', name: 'Le Case Infestate', text: 'Un luogo legato a uno Spirito da una tragedia o da un’evocazione maldestra: ville, ruderi, fari, hotel, chiese sconsacrate. Oggetti che si muovono, echi che si ripetono, stanze che cambiano.' },
  { id: 'caccia', name: 'La Caccia Maledetta', text: 'Uno Spirito perseguita una vittima con una maledizione a tempo, innescata da un primo Nodo. Poi la trascina in un luogo da cui non si esce finché i Nodi non sono sciolti.' },
  { id: 'anime', name: 'Anime Incatenate', text: 'Un oggetto maledetto apre una Frattura con l’aldilà durante un rituale, e le entità entrano nella mente di chi lo usa.' },
  { id: 'aokigahara', name: 'Aokigahara', text: 'Un luogo naturale infestato e isolato dal mondo: foreste, grotte, chalet sperduti, abissi. Lo Spirito controlla la natura e le comunicazioni, e il Nodo principale sta nel cuore dell’area corrotta. Prove fisiche oltre che mentali.' },
  { id: 'limbo', name: 'Il Limbo', text: 'Un Medium porta i Cercatori nell’aldilà. Primo Nodo: la Frattura aperta. Secondo: lo scopo del viaggio. Terzo: la presenza attirata. L’oltretomba cambia a ogni ritorno e ogni round richiama una nuova entità.' },
  { id: 'libero', name: 'Scenario libero', text: 'Inventato al tavolo.' },
]

export const FASI = [
  { id: 1, name: 'Esplorazione', text: 'I Cercatori si presentano ed esplorano. Le manifestazioni sono brevi e non toccano il piano fisico. Finisce quando si trova il primo Nodo.' },
  { id: 2, name: 'Contatto', text: 'Si trovano gli altri Nodi. Lo Spirito è più forte: ferisce, sposta oggetti, usa i poteri del Totem. Finisce con il terzo Nodo.' },
  { id: 3, name: 'Catarsi', text: 'I Cercatori provano a sciogliere i Nodi. Le manifestazioni possono essere mortali.' },
]

export const FINALI = [
  { n: 0, name: 'Tragico', text: 'Lo Spirito non è stato compreso e la sua furia si è scatenata. I sopravvissuti si porteranno dietro i Traumi finché l’entità non li reclamerà.' },
  { n: 1, name: 'Drammatico', text: 'Il mistero è stato appena scalfito: lo Spirito si placa ma non è libero. Gli incubi non finiranno.' },
  { n: 2, name: 'Salvifico', text: 'Il male è stato capito e curato solo in parte: una pace che non durerà. Il tempo seppellirà il peggio.' },
  { n: 3, name: 'Glorioso', text: 'Lo Spirito è libero. I sopravvissuti ricorderanno i sacrifici con gratitudine.' },
]

export type CercStatus = 'vivo' | 'posseduto' | 'fantasma'
export const STATUS_LABEL: Record<CercStatus, string> = { vivo: 'Vivo', posseduto: 'Posseduto', fantasma: 'Fantasma' }

export interface TtSheet {
  game: 'totem'
  archetipo?: ArchetipoId
  background?: string
  relazione?: string
  scopo?: string
  oggetti: string[]
  traumi: string[]
  nodi: string[]
  status: CercStatus
  accent?: string
  accent2?: string
  portrait_url?: string
}
export function tt(c: Pick<Character, 'data'>): TtSheet {
  const d = (c.data ?? {}) as unknown as Partial<TtSheet>
  return { ...d, game: 'totem', oggetti: d.oggetti ?? ['', '', ''], traumi: d.traumi ?? [], nodi: d.nodi ?? [], status: d.status ?? 'vivo' }
}
export const maxTraumi = (s: TtSheet) => (s.archetipo === 'veterano' ? 4 : 3)

/* ------------------------------------------------------------------ moneta */
export interface CoinDice { side: 'testa' | 'croce'; fatal: 'testa' | 'croce'; success: boolean }
export const coinOf = (r: Roll) => (r.kind === 'coin' ? (r.dice as unknown as CoinDice) : null)
export const coinText = (r: Roll) => {
  const c = coinOf(r)
  return c ? `${r.roller_name}: ${c.success ? 'Prova superata' : 'Prova fallita'}${r.label ? ` (${r.label})` : ''}` : r.label
}

/* ------------------------------------------------------------------ stato del tavolo */
export interface BoardState {
  /** messaggio dello Spirito sulla Tavoletta: lettere, cifre, oppure SI / NO / ADDIO */
  msg?: { id: string; text: string; at: string }
  /** timer dello Spirito: null spento, altrimenti 0-9 */
  timer?: number | null
  fase?: number
  nodiSciolti?: number
  finale?: number | null
}
