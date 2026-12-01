// Generatori per il master: nomi, PNG, taverne, complicazioni.
// I nomi vengono da tradizioni reali (onomastica medievale italiana, germanica,
// celtica, norrena, slava, greca, persiana, araba, giapponese, nahuatl e altre)
// e da nomi fantasy composti; le combinazioni e i testi sono originali.

export type NameStyle = 'fantasy' | 'mare' | 'moderno'

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]
const chance = (p: number) => Math.random() < p
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/* ------------------------------------------------------------------ nomi fantasy (Daggerheart) */

export const CULTURES = {
  comune: {
    label: 'Comune',
    given: ['Adelmo', 'Agnese', 'Albera', 'Aldo', 'Alda', 'Amalasunta', 'Anselmo', 'Arduino', 'Ariberto', 'Armida', 'Attone', 'Baldo', 'Bartolo', 'Beatrice', 'Benedetta', 'Berengario', 'Bertilla', 'Bonifacio', 'Brunilde', 'Caterina', 'Cecco', 'Clarice', 'Corrado', 'Costanza', 'Dino', 'Ermengarda', 'Ermes', 'Eugenia', 'Ezzelino', 'Fiammetta', 'Folco', 'Gemma', 'Gherardo', 'Ghita', 'Gilda', 'Ginevra', 'Gisella', 'Goffredo', 'Gualtiero', 'Guido', 'Ildebranda', 'Imelda', 'Isotta', 'Lapo', 'Lisabetta', 'Lotario', 'Matilde', 'Mone', 'Nanni', 'Nerino', 'Nuccia', 'Oderisio', 'Orsola', 'Ottone', 'Pandolfo', 'Piccarda', 'Rainaldo', 'Rosalba', 'Sigismonda', 'Tancredi', 'Tebaldo', 'Teodolinda', 'Ubaldo', 'Ugolino', 'Uberta', 'Violante', 'Zita'],
    family: ['Albrandi', 'Ardenghi', 'Barbadoro', 'Bellacqua', 'Bonaccorsi', 'Brunetti', 'Cavalcanti', 'Corvaglia', 'Dalfiume', 'Donati', 'Fabbrini', 'Ferracane', 'Fieschi', 'Gualandi', 'Lanfranchi', 'Malaspina', 'Mangiaferro', 'Montefeltro', 'Pagani', 'Pellegrini', 'Pescatori', 'Rossellino', 'Salimbeni', 'Scaligeri', 'Strozzi', 'Taddei', 'Tolomei', 'Uberti', 'Vannucci', 'Visdomini', 'di Valcupa', 'da Pietrarossa', 'di Fossanera', 'da Torremozza'],
  },
  elfico: {
    label: 'Elfico',
    given: ['Aelith', 'Aerendil', 'Ailen', 'Almaris', 'Alyndra', 'Arwyth', 'Caelir', 'Celebrin', 'Elaria', 'Elowen', 'Erevan', 'Faelar', 'Galathil', 'Ilyra', 'Ithiel', 'Laerune', 'Lirael', 'Lúthien', 'Maelis', 'Miriel', 'Naelys', 'Nimrais', 'Oriel', 'Quelenna', 'Rhovan', 'Saelith', 'Sylvanor', 'Taelis', 'Thalion', 'Vaelora', 'Yllaris', 'Ysolde'],
    family: ['Aelorin', 'Brezzalunga', 'Caeltharin', 'del Ramo Bianco', 'Ilmarith', 'Lunafoglia', 'Neyrith', 'Ombrachiara', 'Selvadoro', 'Thalanor', 'Vesperis', 'dell’Alba Lenta'],
  },
  nanico: {
    label: 'Nanico',
    given: ['Arngrim', 'Baldrek', 'Bera', 'Borgil', 'Brenna', 'Dagna', 'Dorrin', 'Durgana', 'Eitri', 'Grenda', 'Grimbald', 'Gunnhild', 'Halvar', 'Helga', 'Hrodna', 'Kaldra', 'Korrin', 'Magna', 'Norri', 'Orsik', 'Rangvi', 'Rurik', 'Sigrun', 'Thora', 'Thrain', 'Torbrand', 'Ulfra', 'Vistra'],
    family: ['Barbaferro', 'Battifuoco', 'Cuordipietra', 'Elmoscuro', 'Forgiarossa', 'Incudinera', 'Manodura', 'Martellante', 'Pietrafonda', 'Scavaprofondo', 'Spaccaroccia', 'Tuonacciaio'],
  },
  nordico: {
    label: 'Nordico',
    given: ['Arnbjörn', 'Asta', 'Bjarni', 'Dagny', 'Eirik', 'Freydis', 'Gudrun', 'Hakon', 'Hallbera', 'Ingrid', 'Ivar', 'Jorunn', 'Ketil', 'Leif', 'Ragna', 'Ragnvald', 'Runa', 'Sigurd', 'Solveig', 'Sten', 'Svala', 'Thorvald', 'Tove', 'Ulf', 'Valdis', 'Yrsa'],
    family: ['figlio di Orm', 'figlia di Hrafn', 'Lupogrigio', 'Mezzaneve', 'Pellebianca', 'Sangueduro', 'Ventofreddo', 'Mano d’Orso'],
  },
  celtico: {
    label: 'Celtico',
    given: ['Aífe', 'Aodhan', 'Bran', 'Brigid', 'Cadan', 'Cairbre', 'Ciara', 'Conn', 'Deirdre', 'Eithne', 'Emer', 'Fiachra', 'Fionn', 'Gráinne', 'Kerys', 'Lugh', 'Maelona', 'Muirne', 'Niamh', 'Oisín', 'Orla', 'Ronan', 'Saoirse', 'Tadhg', 'Tegan', 'Una'],
    family: ['Mac Lir', 'Ó Faoláin', 'del Cerchio di Pietre', 'Corvobruno', 'Erbamora', 'Torbalucente'],
  },
  orientale: {
    label: 'Orientale',
    given: ['Akane', 'Daisuke', 'Emi', 'Hana', 'Haruto', 'Hikari', 'Isamu', 'Kaede', 'Kenji', 'Mei', 'Ren', 'Riku', 'Sakura', 'Shin', 'Sora', 'Takeshi', 'Tomoe', 'Yumi', 'Jian', 'Lan', 'Li Na', 'Ming', 'Xiu', 'Zhen'],
    family: ['Akagawa', 'Fujimori', 'Hayashi', 'Kurogane', 'Mizuno', 'Shirasagi', 'Takahara', 'Yamabuki', 'della Gru d’Argento', 'del Fiume Lento'],
  },
  desertico: {
    label: 'Desertico',
    given: ['Amira', 'Anahita', 'Arash', 'Bahram', 'Darius', 'Farah', 'Farid', 'Hafsa', 'Jamal', 'Karim', 'Laila', 'Mahin', 'Nasrin', 'Omid', 'Parisa', 'Rostam', 'Roxana', 'Samir', 'Shirin', 'Soraya', 'Tahmina', 'Yasmin', 'Zahir', 'Zarina'],
    family: ['al-Rashid', 'bin Haytham', 'dalle Dune Rosse', 'Sabbiadoro', 'del Pozzo Antico', 'Zafferano', 'ibn Sahl'],
  },
  silvano: {
    label: 'Silvano',
    given: ['Acacia', 'Alloro', 'Betulla', 'Corniola', 'Felce', 'Gelsomina', 'Ginepro', 'Lichene', 'Malva', 'Muschio', 'Ontano', 'Ortica', 'Quercia', 'Rovo', 'Salice', 'Sorbo', 'Tasso', 'Timo', 'Verbena', 'Vischio'],
    family: ['del Sottobosco', 'Radicefonda', 'Foglialarga', 'del Ruscello Storto', 'Cortecciadura', 'Muschioverde'],
  },
  goblinoide: {
    label: 'Goblin e orchi',
    given: ['Bragga', 'Drukka', 'Ghaz', 'Gorza', 'Grishna', 'Kragg', 'Mogra', 'Nakk', 'Raz', 'Shagra', 'Skrit', 'Snaga', 'Throkk', 'Urga', 'Vrask', 'Yazga', 'Zogg', 'Zukka'],
    family: ['Dentestorto', 'Mangiaruggine', 'Occhiostorto', 'Orecchiamozza', 'Rompicrani', 'Spaccaossa', 'Unghianera', 'Fangoso'],
  },
} as const
export type Culture = keyof typeof CULTURES

const SYL_A = ['al', 'ar', 'bel', 'cor', 'da', 'el', 'fen', 'gal', 'is', 'ka', 'lor', 'mar', 'nor', 'or', 'ra', 'sel', 'tal', 'ul', 'var', 'ze']
const SYL_B = ['a', 'e', 'i', 'o', 'ae', 'ia', 'io', 'ra', 'ri', 'na', 'ne', 'ma', 'la', 'le', 'va', 'de']
const SYL_C = ['n', 'r', 's', 'th', 'l', 'dris', 'wen', 'mir', 'gar', 'vos', 'nel', 'ric', 'dor', 'ys', 'iel', 'an']
/** Nome inventato a sillabe, per quando serve qualcosa di mai sentito. */
export const syllableName = () => cap(pick(SYL_A) + pick(SYL_B) + (chance(0.6) ? pick(SYL_C) : ''))

const EPITHETS = ['il Guercio', 'la Rossa', 'Mezzodente', 'il Muto', 'la Svelta', 'Senzaterra', 'il Vecchio', 'Occhiodifalco', 'Manolesta', 'il Bello', 'la Grigia', 'Pancialarga', 'Tre Dita', 'il Pio', 'la Vedova', 'Lingualunga', 'il Monco', 'Passolento', 'il Rosso', 'la Santa']

export function fantasyName(culture?: Culture) {
  const c = CULTURES[culture ?? pick(Object.keys(CULTURES) as Culture[])]
  const given = chance(0.08) ? syllableName() : pick(c.given)
  const r = Math.random()
  const full = r < 0.7 ? `${given} ${pick(c.family)}` : r < 0.85 ? `${given} ${pick(EPITHETS)}` : given
  return { name: full, culture: c.label }
}

/* ------------------------------------------------------------------ nomi di mare (The Wildsea) */

const SEA_GIVEN = ['Abelard', 'Brina', 'Calloway', 'Corda', 'Dunstan', 'Edda', 'Ferro', 'Gilla', 'Hask', 'Ilse', 'Jory', 'Kesh', 'Linnet', 'Maudrey', 'Nib', 'Ostra', 'Pell', 'Quill', 'Rook', 'Saffi', 'Tamsin', 'Ulla', 'Vesper', 'Wick', 'Yarrow', 'Zinnia', 'Barnacla', 'Ruggine', 'Spora', 'Tarlo', 'Ambra', 'Cardo', 'Muffa', 'Resina', 'Sale', 'Sego', 'Stoppa', 'Torba']
const SEA_FIRST = ['Linfa', 'Resina', 'Foglia', 'Spora', 'Corteccia', 'Ruggine', 'Brina', 'Muschio', 'Radice', 'Cima', 'Ramo', 'Fungo', 'Ghianda', 'Edera', 'Spina']
const SEA_SECOND = ['amara', 'storta', 'secca', 'nera', 'lesta', 'bassa', 'dolce', 'marcia', 'viva', 'cava', 'tesa', 'muta']
const SEA_TITLES = ['Capitana', 'Nostromo', 'Vedetta', 'Cuoca di bordo', 'Mozzo', 'Cartografa', 'Cacciatore di frutta', 'Mercante di spore', 'Taglialegna', 'Pilota', 'Rammendatrice di vele', 'Cerusico']
export function seaName() {
  const g = pick(SEA_GIVEN)
  const r = Math.random()
  const s = `${pick(SEA_FIRST)}${pick(SEA_SECOND)}`
  return { name: r < 0.55 ? `${g} ${s}` : r < 0.8 ? `${g} detto “${pick(SEA_FIRST)}”` : g, culture: pick(SEA_TITLES) }
}

/* ------------------------------------------------------------------ nomi moderni (Totem) */

const MOD_GIVEN = ['Alessia', 'Alice', 'Andrea', 'Bianca', 'Carlo', 'Chiara', 'Dario', 'Elena', 'Emma', 'Federico', 'Francesca', 'Gabriele', 'Giada', 'Giorgio', 'Giulia', 'Irene', 'Lorenzo', 'Luca', 'Marta', 'Matteo', 'Nadia', 'Nicola', 'Ottavia', 'Paolo', 'Rebecca', 'Riccardo', 'Sara', 'Simone', 'Sofia', 'Tommaso', 'Vittoria', 'Arturo', 'Ada', 'Ernesto', 'Ines', 'Osvaldo', 'Rina', 'Teresa', 'Umberto', 'Wanda', 'Mirko', 'Samira', 'Yuri', 'Kevin', 'Aisha', 'Mei', 'Omar', 'Ivana']
const MOD_FAMILY = ['Albanese', 'Barbieri', 'Bellini', 'Benedetti', 'Caruso', 'Colombo', 'Conti', 'De Angelis', 'Esposito', 'Fabbri', 'Ferrara', 'Galli', 'Gentile', 'Greco', 'Leone', 'Lombardi', 'Mancini', 'Marchetti', 'Mariani', 'Moretti', 'Neri', 'Orlando', 'Pellegrino', 'Rinaldi', 'Romano', 'Santoro', 'Serra', 'Testa', 'Valentini', 'Villa', 'Zanetti', 'Corvino', 'Malatesta', 'Sanseverino']
const MOD_ROLE = ['custode della villa', 'parroco del paese', 'vicina impicciona', 'ex inquilino', 'agente immobiliare', 'giornalista locale', 'nipote dell’ultima proprietaria', 'medium da talk show', 'elettricista chiamato per un guasto', 'bambina che gioca nel giardino', 'archivista del comune', 'guardia notturna']
export function modernName() {
  return { name: `${pick(MOD_GIVEN)} ${pick(MOD_FAMILY)}`, culture: pick(MOD_ROLE) }
}

export function nameFor(style: NameStyle, culture?: Culture) {
  return style === 'mare' ? seaName() : style === 'moderno' ? modernName() : fantasyName(culture)
}

/* ------------------------------------------------------------------ PNG completo */

const LOOKS = ['una cicatrice che gli taglia il sopracciglio', 'mani sempre sporche d’inchiostro', 'un cappello troppo grande', 'occhi di due colori diversi', 'denti d’oro che mostra spesso', 'una treccia lunghissima', 'abiti eleganti ma rattoppati', 'un tatuaggio che sale fino al collo', 'un odore di fumo e spezie', 'una benda su un occhio', 'una voce roca da fumatore', 'gioielli che tintinnano a ogni passo', 'una postura rigida da soldato', 'un sorriso che non arriva agli occhi', 'lentiggini ovunque', 'un mantello con lo stemma scucito']
const MANNER = ['parla sottovoce e costringe gli altri ad avvicinarsi', 'ride delle proprie battute prima di finirle', 'chiama tutti “ragazzo” o “ragazza”', 'non guarda mai negli occhi', 'conta qualsiasi cosa ad alta voce', 'cita proverbi che nessuno conosce', 'mastica qualcosa in continuazione', 'interrompe chi parla', 'si scusa per tutto', 'risponde alle domande con altre domande', 'gesticola come se dirigesse un’orchestra', 'parla di sé in terza persona']
const WANTS = ['saldare un debito prima che sia tardi', 'trovare un fratello scomparso', 'farsi un nome in città', 'proteggere un segreto di famiglia', 'vendicare un torto subito anni fa', 'lasciare la regione senza farsi notare', 'ottenere il favore di un nobile', 'recuperare un oggetto rubato', 'dimostrare di non essere un codardo', 'arricchirsi con un solo grande colpo', 'ritrovare la fede perduta', 'tenere unita la propria bottega']
const SECRETS = ['lavora in segreto per una gilda rivale', 'ha ucciso qualcuno e ha preso il suo posto', 'è indebitato con la persona sbagliata', 'sa dove si trova ciò che il gruppo cerca', 'è malato e lo nasconde a tutti', 'ha un figlio di cui nessuno sa nulla', 'è un nobile decaduto sotto falso nome', 'ha visto qualcosa che non doveva vedere', 'vende informazioni a chi paga di più', 'è legato a un patto con un’entità', 'ha tradito il proprio maestro', 'non è chi dice di essere']
const JOBS_FANTASY = ['locandiere', 'fabbra', 'mercante di stoffe', 'guardia cittadina', 'erborista', 'scrivano', 'contrabbandiera', 'cacciatore di taglie', 'sacerdotessa', 'cartografo', 'menestrello', 'capitano di chiatta', 'conciatore', 'usuraia', 'stalliere', 'alchimista']
const JOBS_SEA = ['cuoca di bordo', 'vedetta', 'mercante di semi', 'rigattiere del porto', 'carpentiere navale', 'cacciatrice di bestie', 'ostessa galleggiante', 'cartografo delle chiome', 'raccoglitore di spore', 'pilota di fortuna']

export interface Npc { name: string; origin: string; job: string; look: string; manner: string; want: string; secret: string }
export function npc(style: NameStyle, culture?: Culture): Npc {
  const n = nameFor(style, culture)
  return {
    name: n.name, origin: n.culture,
    job: style === 'moderno' ? n.culture : style === 'mare' ? pick(JOBS_SEA) : pick(JOBS_FANTASY),
    look: pick(LOOKS), manner: pick(MANNER), want: pick(WANTS), secret: pick(SECRETS),
  }
}
export const npcText = (p: Npc) =>
  `${cap(p.job)} (${p.origin}).\nAspetto: ${p.look}.\nModi: ${p.manner}.\nVuole: ${p.want}.\nSegreto: ${p.secret}.`

/* ------------------------------------------------------------------ taverne e locande */

const TAV_ADJ = ['Allegro', 'Zoppo', 'Ubriaco', 'Dorato', 'Affamato', 'Addormentato', 'Guercio', 'Rosso', 'Nero', 'Grasso', 'Saggio', 'Ridente', 'Spennato', 'Sbronzo', 'Fortunato', 'Brontolone', 'Bugiardo', 'Annegato', 'Stanco', 'Bianco']
const TAV_NOUN_M = ['Grifone', 'Cinghiale', 'Corvo', 'Barile', 'Drago', 'Gallo', 'Lupo', 'Boccale', 'Cavaliere', 'Pescatore', 'Frate', 'Montone', 'Mulino', 'Orso', 'Tasso', 'Calderone']
const TAV_NOUN_F = ['Sirena', 'Lanterna', 'Volpe', 'Oca', 'Ancora', 'Giumenta', 'Botte', 'Civetta', 'Strega', 'Pentola', 'Corona', 'Scrofa', 'Lepre', 'Campana']
const fem = (a: string) => a.replace(/o$/, 'a').replace(/e$/, 'e')
const TAV_PATTERNS: (() => string)[] = [
  () => `Al ${pick(TAV_NOUN_M)} ${pick(TAV_ADJ)}`,
  () => `Alla ${pick(TAV_NOUN_F)} ${fem(pick(TAV_ADJ))}`,
  () => `Il ${pick(TAV_NOUN_M)} e la ${pick(TAV_NOUN_F)}`,
  () => `La Locanda del ${pick(TAV_NOUN_M)} ${pick(TAV_ADJ)}`,
  () => `Osteria della ${pick(TAV_NOUN_F)}`,
  () => `Le Tre ${pick(['Botti', 'Lanterne', 'Volpi', 'Sorelle', 'Campane', 'Chiavi', 'Lune'])}`,
  () => `Il ${pick(['Settimo', 'Ultimo', 'Primo'])} ${pick(TAV_NOUN_M)}`,
]
const TAV_SPECIAL = ['zuppa di cipolle che “guarisce tutto”', 'sidro di pere fermentato in botti di quercia', 'stufato di cui nessuno conosce la carne', 'pane nero con miele di castagno', 'birra scura che macchia i denti', 'trota affumicata del fiume vicino', 'torta di more della nonna dell’oste', 'vino annacquato servito come pregiato', 'formaggio così forte che si sente dall’ingresso', 'liquore di erbe che fa vedere cose']
const TAV_HOST = ['un ex mercenario con una gamba sola', 'due sorelle che litigano in continuazione', 'una halfling che sa tutto di tutti', 'un oste silenzioso che annuisce e basta', 'una vedova che non accetta debiti', 'un giovane che ha ereditato il locale e non sa gestirlo', 'un nano che canta mentre spilla', 'un ex sacerdote che benedice ogni boccale']
const TAV_FEATURE = ['un caminetto enorme dove si raccontano storie', 'una bacheca piena di avvisi di taglia', 'un tavolo dove si gioca d’azzardo da tre giorni', 'un bardo che conosce una sola canzone', 'una stanza sul retro sempre chiusa a chiave', 'una testa di bestia impagliata che “guarda” i clienti', 'un pavimento che scricchiola in un punto preciso', 'un cane enorme che dorme davanti alla porta', 'una botola che nessuno ammette di usare', 'un ritratto che cambia espressione']
const TAV_RUMOR = ['qualcuno ha visto luci nel vecchio cimitero', 'il fabbro sta forgiando armi per qualcuno di importante', 'una carovana non è mai arrivata in città', 'il borgomastro ha debiti con la gilda dei ladri', 'nelle fogne vive qualcosa di grosso', 'una nobile cerca scorte discrete per un viaggio', 'il fiume ha restituito un forziere sigillato', 'stanotte i cani hanno ululato tutti insieme', 'un vecchio mappa le caverne a nord e paga bene', 'il tempio ha smesso di suonare le campane']
const TAV_PRICE = ['economica e affollata', 'cara ma discreta', 'pulita e rispettabile', 'malfamata e rumorosa', 'elegante e piena di nobili', 'piccola e accogliente']
export interface Tavern { name: string; kind: string; host: string; special: string; feature: string; rumor: string }
export function tavern(): Tavern {
  return { name: pick(TAV_PATTERNS)(), kind: pick(TAV_PRICE), host: pick(TAV_HOST), special: pick(TAV_SPECIAL), feature: pick(TAV_FEATURE), rumor: pick(TAV_RUMOR) }
}
export const tavernText = (t: Tavern) =>
  `Locanda ${t.kind}.\nGestita da ${t.host}.\nSpecialità: ${t.special}.\nParticolarità: ${t.feature}.\nVoce di corridoio: ${t.rumor}.`

/* ------------------------------------------------------------------ complicazioni */

export const COMPLICATIONS = {
  scontro: {
    label: 'In combattimento',
    list: ['Il terreno cede: chi è al centro della zona scivola di una distanza.', 'Arrivano rinforzi nemici dal lato meno protetto.', 'Un’arma si incastra, si spezza o vola via di mano.', 'Il fuoco si propaga e taglia una via di fuga.', 'Un innocente rimane intrappolato nel mezzo dello scontro.', 'Il nemico afferra qualcosa di prezioso e prova a scappare.', 'Una nebbia improvvisa riduce la vista a distanza Ravvicinata.', 'Il capo nemico propone una tregua con un inganno nascosto.', 'Una struttura sopra il campo di battaglia inizia a crollare.', 'Un alleato del gruppo cambia schieramento all’improvviso.', 'Il rumore attira una bestia molto più pericolosa.', 'Un nemico abbattuto si rialza, più forte di prima.', 'L’acqua inizia a salire rapidamente.', 'La magia nell’aria rende instabile ogni incantesimo.'],
  },
  esplorazione: {
    label: 'In esplorazione',
    list: ['La mappa si rivela sbagliata proprio qui.', 'Una trappola dimenticata scatta alle vostre spalle.', 'Il passaggio è più stretto del previsto: bisogna lasciare qualcosa indietro.', 'Le torce si spengono tutte insieme.', 'Tracce fresche indicano che qualcuno vi sta seguendo.', 'Un’iscrizione avverte di non proseguire, in una lingua che solo uno di voi conosce.', 'Il tesoro c’è, ma è sorvegliato da qualcosa che dorme.', 'Il ponte regge una persona alla volta, forse.', 'Un compagno sente voci che gli altri non sentono.', 'Il ritorno è bloccato: si può solo andare avanti.', 'Il luogo è già stato saccheggiato, ma non del tutto.', 'Il tempo qui scorre in modo strano.'],
  },
  sociale: {
    label: 'In società',
    list: ['Qualcuno riconosce un membro del gruppo da un passato scomodo.', 'L’interlocutore è ubriaco e capisce tutto al contrario.', 'Arriva un rivale che offre di più.', 'Una guardia ascolta più del dovuto.', 'Il patto richiesto ha una clausola nascosta.', 'Si scopre che l’interlocutore è un impostore.', 'Un regalo viene preso come un insulto.', 'La conversazione viene interrotta da un omicidio nella stanza accanto.', 'Qualcuno chiede un favore personale in cambio dell’aiuto.', 'Una voce falsa sul gruppo arriva prima di voi.', 'Il nobile vuole un duello per una questione d’onore.', 'Si accorgono che un PG sta mentendo, ma non dicono nulla… per ora.'],
  },
  viaggio: {
    label: 'In viaggio',
    list: ['Una tempesta costringe a cercare riparo.', 'La strada è bloccata da un posto di blocco non previsto.', 'Un animale da soma si azzoppa.', 'Le provviste sono andate a male.', 'Un viandante chiede di unirsi al gruppo.', 'Banditi chiedono un pedaggio “di protezione”.', 'Un fiume in piena cancella il guado.', 'Qualcuno ha rubato qualcosa durante la notte.', 'Un incendio all’orizzonte cambia il percorso.', 'Il gruppo incrocia una processione che non si può interrompere.', 'Un messaggero vi raggiunge con notizie urgenti.', 'La guida ammette di essersi persa.'],
  },
} as const
export type ComplicationKind = keyof typeof COMPLICATIONS
export const complication = (k?: ComplicationKind) => {
  const kind = k ?? pick(Object.keys(COMPLICATIONS) as ComplicationKind[])
  return { kind, label: COMPLICATIONS[kind].label, text: pick(COMPLICATIONS[kind].list) }
}

/* ------------------------------------------------------------------ bottino per rango */

/** Dadi d12 da tirare in base al rango del gruppo (rarità del manuale). */
export const TIER_LOOT = [
  { tier: 1, label: 'Rango 1', rarity: 'Comune', dice: 1 },
  { tier: 2, label: 'Rango 2', rarity: 'Non comune', dice: 2 },
  { tier: 3, label: 'Rango 3', rarity: 'Raro', dice: 3 },
  { tier: 4, label: 'Rango 4', rarity: 'Leggendario', dice: 4 },
] as const
