/**
 * Ambienti del manuale (SRD), tradotti.
 * `advs` sono i nomi inglesi degli avversari suggeriti: si cercano nel bestiario per proporli.
 */
export type EnvKind = 'Esplorazione' | 'Sociale' | 'Attraversamento' | 'Evento'
export interface EnvFeature {
  name: string
  kind: 'Passivo' | 'Azione' | 'Reazione'
  text: string
  list?: string[]
  /** Domande per ispirare la scena. */
  q?: string
}
export interface EnvironmentDef {
  id: string
  name: string
  tier: number
  kind: EnvKind
  desc: string
  impulses: string
  difficulty: string
  /** Avversari suggeriti, come testo. */
  advText: string
  /** Gli stessi, coi nomi inglesi del bestiario. */
  advs: string[]
  features: EnvFeature[]
  custom?: boolean
}

export const ENVIRONMENTS: EnvironmentDef[] = [
  {
    id: 'abandoned-grove', name: 'Bosco Abbandonato', tier: 1, kind: 'Esplorazione',
    desc: 'Un antico boschetto druidico ormai in disuso, completamente reclamato dalla natura.',
    impulses: 'Attirare i curiosi, far riecheggiare il passato', difficulty: '11',
    advText: 'Bestie (Orso, Lupo Terribile, Serpente di Vetro), Guardiani del boschetto (Treant Minore, Soldato Silvano, Giovane Driade)',
    advs: ['Bear', 'Dire Wolf', 'Glass Snake', 'Minor Treant', 'Sylvan Soldier', 'Young Dryad'],
    features: [
      { name: 'Campo di Battaglia Invaso dalla Vegetazione', kind: 'Passivo', text: 'Qui si è combattuta una battaglia. Un PG può effettuare un Tiro Istinto per riconoscerne le tracce. Con un successo con Speranza scopre tutte e tre le informazioni qui sotto; con un successo con Paura ne scopre due. Con un fallimento può marcare uno Stress per scoprirne una e avere vantaggio al prossimo tiro azione per indagare. Un PG con un background o un’Esperienza adatti scopre un dettaglio in più e può fare una domanda sulla scena, ricevendo una risposta sincera (anche se non sempre completa).', list: ['Tracce di battaglia (armi e rami spezzati, solchi nel terreno) sono sparse ovunque.', 'Un tronco coperto di muschio è in realtà il cadavere di un treant.', 'Gli alberi ancora in piedi sono contorti in modi strani, come da una magia potente.'], q: 'Perché questi gruppi sono arrivati allo scontro? Perché il boschetto oggi è abbandonato?' },
      { name: 'Viticci Uncinati', kind: 'Azione', text: 'Scegliete un punto nel boschetto. Tutti i bersagli entro distanza Prossima da quel punto devono riuscire in un Tiro Reazione Agilità o subire 1d8+3 danni fisici e restare Trattenuti dai rovi. Restano Trattenuti finché non si liberano con un Tiro Astuzia o Forza riuscito, o infliggendo almeno 6 danni ai rovi.', q: 'Quanti rovi ci sono? Dove vi afferrano? Vi tirano giù o vi sollevano da terra?' },
      { name: 'Non Siete i Benvenuti Qui', kind: 'Azione', text: 'Una Giovane Driade, due Soldati Silvani e tanti Treant Minori quanti sono i PG compaiono per affrontare il gruppo che ha osato entrare.', q: 'Cosa nascondono i guardiani? Quale minaccia alla foresta potrebbero affrontare i PG per placare la Driade?' },
      { name: 'Profanatore', kind: 'Azione', text: 'Spendete una Paura per evocare un Elementale Minore del Caos, attirato dagli echi di violenza e discordia. Compare entro distanza Lontana da un PG a scelta e prende subito i riflettori.', q: 'Di che colore diventa l’erba quando compare? Come deforma il caos insetti e piccoli animali del boschetto?' },
    ],
  },
  {
    id: 'ambushed', name: 'Imboscata!', tier: 1, kind: 'Evento',
    desc: 'Un’imboscata preparata per cogliere di sorpresa un gruppo ignaro.',
    impulses: 'Sopraffare, disperdere, circondare', difficulty: 'Speciale (vedi Forza Relativa)', advText: 'Qualsiasi', advs: [],
    features: [
      { name: 'Forza Relativa', kind: 'Passivo', text: 'La Difficoltà di questo ambiente è pari a quella dell’avversario con la Difficoltà più alta.', q: 'Chi dà il segnale dell’imboscata? Cosa rende chiaro che è lui a comandare?' },
      { name: 'Sorpresa!', kind: 'Azione', text: 'Gli assalitori si rivelano al gruppo: ottenete 2 Paure e i riflettori passano subito a uno degli avversari in agguato.', q: 'Cosa vogliono dal gruppo? Come lo riflettono le loro tattiche?' },
    ],
  },
  {
    id: 'ambushers', name: 'Agguato', tier: 1, kind: 'Evento',
    desc: 'Un’imboscata preparata dai PG per cogliere di sorpresa avversari ignari.',
    impulses: 'Fuggire, raggrupparsi, proteggere i più deboli', difficulty: 'Speciale (vedi Forza Relativa)', advText: 'Qualsiasi', advs: [],
    features: [
      { name: 'Forza Relativa', kind: 'Passivo', text: 'La Difficoltà di questo ambiente è pari a quella dell’avversario con la Difficoltà più alta.', q: 'Quale avversario è il meno preparato? E quale il più preparato?' },
      { name: 'Da Dove Arrivano?', kind: 'Reazione', text: 'Quando un PG fa scattare l’imboscata contro avversari ignari, perdete 2 Paure e il primo tiro attacco di un PG ha vantaggio.', q: 'Cosa stavano facendo gli avversari quando è scattata l’imboscata? Come cambia il loro modo di combattere?' },
    ],
  },
  {
    id: 'burning-heart', name: 'Cuore Bruciante dei Boschi', tier: 3, kind: 'Esplorazione',
    desc: 'Una densa cenere indaco riempie l’aria intorno a un albero altissimo coperto di muschio, che brucia senza fine con fiamme di un blu malsano.',
    impulses: 'Battere un ritmo innaturale che tutti devono seguire, corrompere il bosco', difficulty: '16',
    advText: 'Bestie (Orso, Serpente di Vetro), Elementali (Scintilla Elementale), Difensori Verdeggianti (Driade, Treant di Quercia, Cavaliere Cervo)',
    advs: ['Bear', 'Glass Snake', 'Elemental Spark', 'Dryad', 'Oak Treant', 'Stag Knight'],
    features: [
      { name: 'Fulcro di Magia del Caos', kind: 'Passivo', text: 'Quando un PG effettua un Tiro Incantesimo, tira due Dadi della Paura e tiene il risultato più alto.', q: 'Che effetto fa usare la magia in questo luogo toccato dal caos? Cosa temete succeda se perdete il controllo dell’incantesimo?' },
      { name: 'La Fiamma Indaco', kind: 'Passivo', text: 'I PG che si avvicinano all’albero centrale possono effettuare un Tiro Conoscenza per riconoscere la magia che ha consumato questo luogo. Con un successo scoprono tre dei dettagli qui sotto (due con un successo con Paura). Con un fallimento possono marcare uno Stress per scoprirne uno e avere vantaggio al prossimo tiro azione per indagare.', list: ['È opera della magia dei Caduti.', 'La corruzione si diffonde attraverso il muschio di cenere.', 'Si può purificare solo con un rituale di magia naturale: Conto alla Rovescia di Progresso (8).'], q: 'Quale culto dei Caduti ha corrotto questo bosco? Cosa ne hanno già fatto del legno e della linfa maledetti?' },
      { name: 'Viticci Avvolgenti', kind: 'Azione', text: 'Viticci animati e irti di spine schizzano dal sottobosco per avvinghiare i PG. Il bersaglio deve riuscire in un Tiro Reazione Agilità o diventare Trattenuto e Vulnerabile finché non si libera (togliendo entrambe le condizioni) con un Tiro Astuzia o Forza riuscito, o infliggendo 10 danni ai viticci. Ogni volta che tenta di liberarsi subisce 1d8+4 danni fisici e perde una Speranza.', q: 'Quali ricordi dolorosi riaffiorano mentre le spine penetrano la carne?' },
      { name: 'Costrutti di Carbone', kind: 'Azione', text: 'Animali deformi avvolti da fiamme indaco travolgono un punto a vostra scelta. Tutti i bersagli entro distanza Ravvicinata da quel punto effettuano un Tiro Reazione Agilità: chi fallisce subisce 3d12+3 danni fisici, chi riesce la metà.', q: 'Sono animali veri consumati dalla fiamma o solo costrutti della magia corruttrice?' },
      { name: 'Cenere Soffocante', kind: 'Reazione', text: 'Conto alla Rovescia (ciclico 6). Quando i PG entrano nel Cuore Ardente, attivatelo. Quando scatta, tutti i personaggi effettuano un Tiro Reazione Forza o Istinto: chi fallisce subisce 4d6+5 danni fisici diretti, chi riesce la metà. Maschere o abiti protettivi danno vantaggio al tiro.', q: 'Quali allucinazioni provoca la cenere? Che sapore strano ha?' },
    ],
  },
  {
    id: 'bustling-marketplace', name: 'Mercato Affollato', tier: 1, kind: 'Sociale',
    desc: 'Il cuore economico dell’insediamento, con artigiani del posto, mercanti di passaggio e clienti di ogni ceto.',
    impulses: 'Comprare a poco e vendere a tanto, tentare e allettare con merci da vicino e da lontano', difficulty: '10',
    advText: 'Guardie (Guardia Armata, Capo delle Guardie), Ladro Mascherato, Mercante',
    advs: ['Bladed Guard', 'Head Guard', 'Masked Thief', 'Merchant'],
    features: [
      { name: 'Inclinare la Bilancia', kind: 'Passivo', text: 'I PG possono avere vantaggio a un Tiro Presenza offrendo una manciata d’oro durante l’interazione.', q: 'Va bene qualsiasi moneta o solo quella locale? Quanto è sfacciata l’offerta?' },
      { name: 'Ritrovamento Inatteso', kind: 'Azione', text: 'Rivelate ai PG che uno dei mercanti ha qualcosa che vogliono o di cui hanno bisogno: cibo della loro terra, un libro raro, componenti magiche, una dubbia mappa del tesoro, una chiave magica.', q: 'Che prezzo, oltre all’oro, chiederà il mercante per questa rarità?' },
      { name: 'Dita Appiccicose', kind: 'Azione', text: 'Un ladro prova a rubare qualcosa a un PG. Il PG deve riuscire in un Tiro Istinto per accorgersene, altrimenti perde un oggetto scelto dal GM mentre il ladro fugge a distanza Ravvicinata. Per recuperarlo i PG devono completare un Conto alla Rovescia di Progresso (6) per inseguirlo prima che lui completi un Conto alla Rovescia di Conseguenza (4) e raggiunga il suo nascondiglio.', q: 'Cosa ha spinto questa persona a borseggiare? Dov’è il suo nascondiglio e come è rimasto segreto?' },
      { name: 'La Folla si Chiude', kind: 'Reazione', text: 'Quando un PG si separa dal gruppo, la folla si sposta e lo isola dagli altri.', q: 'Dove lo trascina la folla? Come si sente, solo ma circondato?' },
    ],
  },
  {
    id: 'castle-siege', name: 'Assedio al Castello', tier: 3, kind: 'Evento',
    desc: 'Un assedio in corso, con un esercito che combatte per entrare in un castello fortificato.',
    impulses: 'Fiaccare la voglia di combattere, aprire una breccia, far crescere la tensione', difficulty: '17',
    advText: 'Mercenari (Schermagliatore, Mercenario, Duellante Arcano, Maestro d’Armi), Forze nobiliari (Drappello di Arcieri, Coscritto, Soldato Scelto, Cavaliere del Reame)',
    advs: ['Harrier', 'Sellsword', 'Spellblade', 'Weaponmaster', 'Archer Squadron', 'Conscript', 'Elite Soldier', 'Knight of the Realm'],
    features: [
      { name: 'Entrata Segreta', kind: 'Passivo', text: 'Un PG può trovare o ricordare un passaggio segreto nel castello con un Tiro Istinto o Conoscenza riuscito.', q: 'Come entrano senza rivelare il passaggio agli assedianti? I difensori lo sorvegliano?' },
      { name: 'Armi d’Assedio (Cambio di Ambiente)', kind: 'Azione', text: 'Conto alla Rovescia di Conseguenza (6). Gli assedianti schierano macchine d’assedio per abbattere le fortificazioni. Attivate il conto quando inizia l’assedio (per un assedio lungo, rendetelo a lungo termine). Quando scatta, le difese sono state sfondate e gli assedianti dilagano: ottenete 2 Paure, poi passate all’ambiente Battaglia Campale e dategli i riflettori.', q: 'Quali macchine d’assedio usano? Magiche, comuni o entrambe? Quali difese devono superare i personaggi?' },
      { name: 'Rinforzi!', kind: 'Azione', text: 'Evocate come rinforzi, entro distanza Lontana da un PG a scelta, un Cavaliere del Reame, tanti Seguaci di rango 3 quanti sono i PG e due avversari a vostra scelta. Il Cavaliere del Reame prende subito i riflettori.', q: 'Chi colpiscono per primo? In che formazione si dispongono?' },
      { name: 'Danno Collaterale', kind: 'Reazione', text: 'Quando un avversario viene sconfitto, potete spendere una Paura perché un colpo vagante di una macchina d’assedio colpisca un punto del campo. Tutti i bersagli entro distanza Prossima da quel punto effettuano un Tiro Reazione Agilità.', list: ['Chi fallisce subisce 3d8+3 danni fisici o magici e marca uno Stress.', 'Chi riesce marca uno Stress.'], q: 'Quali detriti vengono scagliati? Cosa si rompe che non si potrà riparare facilmente?' },
    ],
  },
  {
    id: 'chaos-realm', name: 'Regno del Caos', tier: 4, kind: 'Attraversamento',
    desc: 'Uno spazio ultraterreno dove le leggi della realtà sono instabili e pericolose.',
    impulses: 'Annientare ogni certezza, divorare il potere, sfidare la logica', difficulty: '20',
    advText: 'Mostruosità dei Reami Esterni (Abominio, Corruttore, Schiavo)',
    advs: ['Outer Realms Abomination', 'Outer Realms Corrupter', 'Outer Realms Thrall'],
    features: [
      { name: 'Architetture Impossibili', kind: 'Passivo', text: 'Il su è giù, il giù è destra, la destra è verso le stelle. Gravità e direzioni sono in continuo mutamento, e attraversare questo reame è un’odissea che richiede un Conto alla Rovescia di Progresso (8). Con un fallimento il PG marca uno Stress oltre alle altre conseguenze del tiro.', q: 'Che effetto fa muoversi in uno spazio così alieno? A quale punto di riferimento vi aggrappate per non perdere l’equilibrio? Quali luoghi bizzarri attraversate?' },
      { name: 'Questo Posto Ti Porterà Via Tutto Ciò che Sei', kind: 'Azione', text: 'Conto alla Rovescia (ciclico 1d4). Attivatelo. Quando scatta, tutti i PG devono riuscire in un Tiro Reazione Presenza o il loro tratto più alto si riduce temporaneamente di 1d4, a meno che non marchino tanti Stress quanto quel valore. I punti persi si recuperano con un successo critico o fuggendo dal Reame del Caos.', q: 'Come cerca questo luogo di rubarvi ciò che vi rende leggendari? Che effetto fa sentirsi portare via quel potere?' },
      { name: 'Disfare', kind: 'Azione', text: 'Spendete una Paura per costringere un PG a un Tiro Reazione Forza. Se fallisce subisce 4d10 danni magici diretti; se riesce marca uno Stress.', q: 'Quale scorcio di altri mondi intravedete mentre questo luogo cerca di disfarvi? Quale lato del vostro carattere cerca di cancellare?' },
      { name: 'Predatori dei Reami Esterni', kind: 'Azione', text: 'Spendete una Paura per evocare un Abominio, un Corruttore e 2d6 Schiavi dei Reami Esterni, che compaiono entro distanza Ravvicinata da un PG a scelta sfidando logica e causalità. Date subito i riflettori a uno di loro; potete spendere un’altra Paura perché il suo attacco base riesca automaticamente.', q: 'Quali resti del mondo frantumato si lasciano dietro inseguendo la carne viva? Quali riflessi di ciò che erano intravedete tra un istante di furia e l’altro?' },
      { name: 'Realtà Disorientante', kind: 'Reazione', text: 'Con un risultato con Paura, potete chiedere al PG di descrivere quale delle sue paure evoca il Reame del Caos mentre la realtà si disfa e si ricompone davanti a lui. Il PG perde una Speranza; se era l’ultima, ottenete una Paura.', q: 'Quale momento vede? Se è un ricordo, come lo deforma questo luogo? Quanto sarà difficile tenersi stretto il ricordo vero?' },
    ],
  },
  {
    id: 'cliffside-ascent', name: 'Scalare la Parete', tier: 1, kind: 'Attraversamento',
    desc: 'Una parete rocciosa ripida, abbastanza alta da rendere pericolosa la salita.',
    impulses: 'Far precipitare gli impreparati verso una fine rocciosa, attirare con la promessa di ciò che c’è in cima', difficulty: '12',
    advText: 'Costrutto, Difensore dalle Radici Profonde, Scorpione Gigante, Serpente di Vetro',
    advs: ['Construct', 'Deeproot Defender', 'Giant Scorpion', 'Glass Snake'],
    features: [
      { name: 'La Scalata', kind: 'Passivo', text: 'Scalare la parete richiede un Conto alla Rovescia di Progresso (12), che avanza così quando i PG effettuano un tiro azione per arrampicarsi. Quando scatta, il gruppo ha raggiunto la cima.', list: ['Successo critico: scende di 3', 'Successo con Speranza: scende di 2', 'Successo con Paura: scende di 1', 'Fallimento con Speranza: nessun avanzamento', 'Fallimento con Paura: sale di 1'], q: 'In che strane forme sono disposte le pietre? Quali avvertimenti inquietanti hanno lasciato gli avventurieri precedenti?' },
      { name: 'Chiodi Ancora Piantati', kind: 'Passivo', text: 'Chi è passato prima ha lasciato grossi chiodi di metallo per aiutarsi nella salita. Se un PG che li usa fallisce un tiro azione per arrampicarsi, può marcare uno Stress invece di far risalire il conto.', q: 'Cosa dicono forma e materiale dei chiodi su chi li ha piantati? Quanto sono distanti l’uno dall’altro?' },
      { name: 'Caduta', kind: 'Azione', text: 'Spendete una Paura perché un appiglio di un PG ceda e lui precipiti. Se non viene salvato con l’azione successiva, tocca terra e il conto risale di 2. Il PG subisce 1d12 danni fisici se il conto è tra 8 e 12, 2d12 tra 4 e 7, 3d12 se è a 3 o meno.', q: 'Da cosa capite che molti sono già caduti qui? Cosa vive in queste pareti e cerca di spaventare gli scalatori per un pasto facile?' },
    ],
  },
  {
    id: 'cult-ritual', name: 'Rituale del Culto', tier: 2, kind: 'Evento',
    desc: 'Un culto dei Caduti si raduna intorno a un sigillo degli dèi sconfitti e a un falò che arde di un verde malsano.',
    impulses: 'Profanare la terra, unire il Reame Mortale con i Circoli Inferiori', difficulty: '14',
    advText: 'Culto dei Caduti (Adepto del Culto, Zanna del Culto, Iniziato del Culto, Custode dei Segreti)',
    advs: ['Cult Adept', 'Cult Fang', 'Cult Initiate', 'Secret-Keeper'],
    features: [
      { name: 'Terreno Sconsacrato', kind: 'Passivo', text: 'I cultisti hanno consacrato questo luogo agli Dèi Caduti e la loro influenza lo impregna. In questo ambiente il Dado Speranza dei PG diventa un d10. La profanazione si rimuove con un Conto alla Rovescia di Progresso (6).', q: 'Come si accorgono i PG che qualcosa non va? Quali paure riaffiorano mentre la speranza è tenuta a bada?' },
      { name: 'Potenza Blasfema', kind: 'Azione', text: 'Parte del potere del rituale viene incanalata in un cultista per respingere gli intrusi. Scegliete un avversario che diventa Infuso di una magia terribile fino alla fine della scena o finché non viene sconfitto. Prende subito i riflettori e ottiene uno dei benefici qui sotto, o tutti e tre se spendete una Paura.', list: ['Vantaggio a tutti gli attacchi.', '1d10 danni in più quando un attacco riesce.', 'Il privilegio Inesorabile (2), Passivo: può avere i riflettori fino a due volte per turno del GM (spendendo Paura come al solito).'], q: 'Come cambia il suo aspetto? Quali paure risvegliano i suoi colpi?' },
      { name: 'L’Evocazione', kind: 'Reazione', text: 'Conto alla Rovescia (6). Quando i PG entrano in scena o il culto inizia il rituale per evocare un demone, attivatelo e scegliete l’avversario che guida il rituale. Il conto scende quando un PG tira con Paura. Quando scatta, evocate un Demone Minore entro distanza Prossima dal capo del rituale. Se il capo viene sconfitto, il conto termina senza effetto perché il rituale fallisce.', q: 'Cosa farà il culto con il demone al guinzaglio? Cosa proverà a evocare dopo?' },
      { name: 'Completare la Cerimonia', kind: 'Reazione', text: 'Se il capo del rituale è bersaglio di un attacco o di un incantesimo, un alleato entro distanza Prossima può marcare uno Stress per diventarne lui il bersaglio.', q: 'Che effetto fa vedere tanta devozione al servizio della paura e del dominio?' },
    ],
  },
  {
    id: 'divine-usurpation', name: 'Usurpazione Divina', tier: 4, kind: 'Evento',
    desc: 'Un rituale immenso per sfondare le porte dei Sacrari Superni e spodestare gli stessi Nuovi Dèi.',
    impulses: 'Accumulare potere, intimorire, ridurre al silenzio il dissenso', difficulty: '20',
    advText: 'Arcinegromante, Truppe d’Assalto Cadute, Cacciatore di Mortali, Oracolo della Rovina, Zombi Perfetto',
    advs: ['Arch-Necromancer', 'Fallen Shock Troops', 'Mortal Hunter', 'Oracle of Doom', 'Perfected Zombie'],
    features: [
      { name: 'Ultimi Ritocchi', kind: 'Passivo', text: 'La prima volta che l’ambiente prende i riflettori, designate un avversario come l’Usurpatore che vuole rovesciare gli dèi. Attivate un Conto alla Rovescia a Lungo Termine (8) mentre raccoglie ciò che gli serve per il rituale. Quando scatta, date i riflettori all’ambiente per usare “L’Inizio della Fine”. Finché questo ambiente è in gioco potete tenere fino a 15 Paure.', q: 'Cosa manca ancora all’Usurpatore: il cuore di un Alto Serafino? La calamita di un antico varco? La lealtà di due nemici giurati? Le lacrime di un’anima pura?' },
      { name: 'Benedizione Divina', kind: 'Passivo', text: 'Quando un PG ottiene un successo critico, può spendere 2 Speranza per ricaricare un’abilità con usi limitati (una volta per riposo, una volta per sessione…).', q: 'Quale dio vi favorisce in questa lotta? Come si riflette la sua influenza nel vostro potere rinnovato?' },
      { name: 'Torma di Profanatori', kind: 'Azione', text: 'Spendete 2 Paure per evocare 1d4+2 Truppe d’Assalto Cadute entro distanza Ravvicinata dall’Usurpatore. Date loro subito i riflettori per usare un’azione “Attacco di Gruppo”.', q: 'Quale Alto Caduto servono? Di quale dio vogliono divorare la carne?' },
      { name: 'Uccisore di Divinità', kind: 'Azione', text: 'Se il Conto dell’Assedio Divino (vedi “L’Inizio della Fine”) è scattato, potete spendere 3 Paure per descrivere l’Usurpatore che uccide uno degli dèi dei Sacrari Superni e ne divora il potere. L’Usurpatore toglie 2 PF; aumentatene Difficoltà, danni o modificatore d’attacco, oppure dategli un nuovo privilegio del dio ucciso.', q: 'Quale dio cade? Quali sono le sue ultime parole? Come si manifesta il potere rubato?' },
      { name: 'L’Inizio della Fine', kind: 'Reazione', text: 'Quando scatta il conto dei “Ultimi Ritocchi”, l’Usurpatore inizia a martellare le porte dei Sacrari. Attivate un Conto dell’Assedio Divino (10). Date i riflettori all’Usurpatore per descriverne l’assalto: il conto scende di 1. Se l’Usurpatore subisce un danno Maggiore o peggiore, sale di 1. Quando scatta, l’Usurpatore infrange la barriera tra il Reame Mortale e i Sacrari per uccidere gli dèi e prenderne il posto: ottenete una Paura per ogni suo PF non marcato e potete usare subito “Uccisore di Divinità” senza spendere Paura come mossa del GM aggiuntiva.', q: 'Come si contorce il Reame Mortale mentre l’ordine naturale viene violato? Quali mortali assistono da lontano a questa blasfemia?' },
      { name: 'Fulcro del Rituale', kind: 'Reazione', text: 'Con qualsiasi fallimento con Paura contro l’Usurpatore, il PG marca 1d4 Stress per il contraccolpo di energia magica.', q: 'Quali visioni di fallimenti passati vi tormentano? Come le distorce l’Usurpatore?' },
    ],
  },
  {
    id: 'hallowed-temple', name: 'Tempio Santificato', tier: 2, kind: 'Sociale',
    desc: 'Un tempio animato ma ben tenuto, che offre cure e celebra funzioni regolari, guidato da un sacerdote o da un serafino.',
    impulses: 'Unire il Reame Mortale con i Sacrari Superni, mostrare la potenza del divino, dare aiuto e conforto ai fedeli', difficulty: '13',
    advText: 'Guardie (Guardia Arciere, Guardia Armata, Capo delle Guardie)',
    advs: ['Archer Guard', 'Bladed Guard', 'Head Guard'],
    features: [
      { name: 'Un Luogo di Guarigione', kind: 'Passivo', text: 'Un PG che riposa nel Tempio Consacrato toglie automaticamente tutti i PF.', q: 'Che profumo ha l’incenso? Che canti intonano gli accoliti?' },
      { name: 'Ispirazione Divina', kind: 'Passivo', text: 'Un PG che prega una divinità nel tempio può effettuare un Tiro Istinto per ricevere risposte. Se il dio invocato non è gradito in questo tempio, il tiro ha svantaggio.', list: ['Successo critico: informazioni chiare e 1d4 Speranza, che può dividere col gruppo se ne condivide la visione.', 'Successo con Speranza: informazioni chiare.', 'Successo con Paura: brevi lampi di intuizione e un’impressione emotiva che suggerisce la risposta.', 'Qualsiasi fallimento: solo vaghi lampi; può marcare uno Stress per ricevere un’immagine chiara ma senza contesto.'], q: 'Che effetto fa essere toccati da questa visione? Quale sensazione resta quando le immagini svaniscono?' },
      { name: 'Speranza Indomabile', kind: 'Reazione', text: 'Una volta per scena, ogni PG può marcare uno Stress per trasformare un risultato con Paura in un risultato con Speranza.', q: 'A quali emozioni o ricordi vi aggrappate quando la paura incalza?' },
      { name: 'Censura Divina', kind: 'Reazione', text: 'Quando i PG hanno violato il tempio, bestemmiato o offeso il clero, potete spendere una Paura per evocare un Alto Serafino e 1d4 Guardie Armate entro distanza Ravvicinata dal sacerdote anziano.', q: 'Quali simboli mostrano che sono agenti consacrati della divinità? Chi guida il gruppo e cosa lo ha portato a questa vocazione?' },
    ],
  },
  {
    id: 'haunted-city', name: 'Città Infestata', tier: 2, kind: 'Esplorazione',
    desc: 'Una città abbandonata, popolata dagli spiriti inquieti di epoche passate.',
    impulses: 'Fuorviare e disorientare, rivivere apocalissi pubbliche e personali', difficulty: '14',
    advText: 'Fantasmi (Arciere Spettrale, Capitano Spettrale, Guardiano Spettrale), versioni spettrali di altri avversari (vedi Forma Spettrale)',
    advs: ['Spectral Archer', 'Spectral Captain', 'Spectral Guardian'],
    features: [
      { name: 'Conoscenza Sepolta', kind: 'Passivo', text: 'La città ha misteri infiniti da svelare. Un PG che cerca informazioni sulla città caduta può effettuare un Tiro Istinto o Conoscenza per scoprire qualcosa e trovare bottino (forse infestato).', list: ['Successo critico: informazioni preziose e un oggetto utile collegato.', 'Successo con Speranza: informazioni preziose.', 'Successo con Paura: informazioni vaghe o incomplete.', 'Qualsiasi fallimento: marcate uno Stress per trovare una pista dopo una ricerca estenuante.'], q: 'Quali segreti più grandi custodisce la città? Perché tanti fantasmi sono rimasti? Quali avventurieri hanno già fatto una brutta fine qui?' },
      { name: 'Forma Spettrale', kind: 'Passivo', text: 'Gli avversari che compaiono qui sono spettrali: hanno resistenza ai danni fisici e possono marcare uno Stress per muoversi fino a distanza Ravvicinata attraverso oggetti solidi.', q: 'Quali ferite raccontano come sono morti? Quale scopo incompiuto li trattiene nel Piano Mortale?' },
      { name: 'Vicoli Ciechi', kind: 'Azione', text: 'I fantasmi di un’altra epoca rievocano scene del loro tempo: una festa di strada, una rivoluzione, un colpo. Queste apparizioni cambiano la città intorno ai PG, bloccando la via alle loro spalle, costringendoli a una deviazione o mettendoli alla prova (per esempio scambiandoli per ladri rivali).', q: 'Cosa vogliono da voi i fantasmi? Cosa vi serve da loro?' },
      { name: 'L’Apocalisse che Fu', kind: 'Azione', text: 'Spendete una Paura per far riaffiorare l’eco di un disastro che devastò la città. Attivate un Conto alla Rovescia di Progresso (5) mentre la catastrofe si ripete intorno ai PG: per completarlo e fuggire devono superare incendi, folle in fuga, edifici che crollano, strade che si sgretolano, ricordando la storia e cercando indizi per sfuggire all’inevitabile.', q: 'È questo il disastro che ha fatto abbandonare la città? Cosa se ne sa, e come può aiutare i PG a salvarsi?' },
    ],
  },
  {
    id: 'imperial-court', name: 'Corte Imperiale', tier: 4, kind: 'Sociale',
    desc: 'Il maestoso dominio di un impero potente, sfarzosamente arredato con tesori rubati.',
    impulses: 'Giustificare e perpetuare il dominio imperiale, sedurre i rivali con promesse di potere e agi', difficulty: '20',
    advText: 'Guardia Armata, Cortigiano, Cavaliere del Reame, Monarca, Spia',
    advs: ['Bladed Guard', 'Courtesan', 'Knight of the Realm', 'Monarch', 'Spy'],
    features: [
      { name: 'Tutte le Strade Portano Qui', kind: 'Passivo', text: 'Alla Corte Imperiale un PG ha svantaggio ai Tiri Presenza per azioni che non si addicono allo stile di vita imperiale o che non sostengono il dominio dell’impero.', q: 'Come rende difficile la lingua stessa anche solo parlare di alternative? Quali vantaggi evidenti della lealtà creano attrito?' },
      { name: 'Vassalli Rivali', kind: 'Passivo', text: 'A corte i PG trovano sudditi, vassalli e supplici che competono per il favore, cercano la vicinanza al potere, scambiano favori per lealtà e cercano di elevarsi sugli altri. Alcuni sono disperati e vogliono rovinare i rivali; altri potrebbero perfino aprirsi a discorsi al limite della sedizione.', q: 'Cosa ci guadagnano dal vassallaggio, e quanto è costato? Quale sfruttamento li spinge a pensare di opporsi all’inarrestabile?' },
      { name: 'La Solennità dell’Impero', kind: 'Azione', text: 'Spendete una Paura per offrire a un PG un’occasione d’oro, o la realizzazione di un grande obiettivo, in cambio di obbedienza o sostegno all’impero. Il bersaglio effettua un Tiro Reazione Presenza. Se fallisce, deve marcare tutto lo Stress o accettare; se ha già tutto lo Stress marcato, deve accettare o esiliarsi dall’impero. Se riesce, marca 1d4 Stress per la tentazione.', q: 'Cosa desiderano tanto i PG da pensare di schierarsi con questo potere spietato? Come hanno fatto gli agenti imperiali a conoscere i loro desideri più grandi?' },
      { name: 'Decreto Imperiale', kind: 'Azione', text: 'Spendete una Paura per far scendere di 1d4 un conto alla rovescia a lungo termine legato ai piani dell’impero. Se scatta, a corte viene proclamato un annuncio mentre il piano si compie.', q: 'Quale dimostrazione di potere o passaggio di ricchezze è servito per accelerare il piano? Quali vite ne sono state sconvolte?' },
      { name: 'Occhi Ovunque', kind: 'Reazione', text: 'Con un risultato con Paura, potete spendere una Paura perché qualcuno fedele all’impero senta discorsi sediziosi a corte. Un PG deve riuscire in un Tiro Reazione Istinto per accorgersi di essere stato ascoltato, così da poter fermare il testimone prima di essere smascherati.', q: 'Come l’impero ha legato a sé questo testimone? Perché il suo primo istinto è proteggerlo, anche se non lo tratta bene?' },
    ],
  },
  {
    id: 'local-tavern', name: 'Taverna Locale', tier: 1, kind: 'Sociale',
    desc: 'Una taverna vivace, cuore della vita sociale del paese.',
    impulses: 'Offrire occasioni agli avventurieri, far crescere la comunità', difficulty: '10',
    advText: 'Guardie (Guardia Armata, Capo delle Guardie), Mercenari (Schermagliatore, Mercenario, Duellante Arcano, Maestro d’Armi), Mercante',
    advs: ['Bladed Guard', 'Head Guard', 'Harrier', 'Sellsword', 'Spellblade', 'Weaponmaster', 'Merchant'],
    features: [
      { name: 'Che si Dice in Giro?', kind: 'Passivo', text: 'Un PG può chiedere all’oste, al personale o agli avventori di fatti locali, voci e possibili lavori con un Tiro Presenza. Con un successo sceglie due dei dettagli qui sotto, tre con un successo critico. Con un fallimento ne sceglie uno e marca uno Stress mentre il paesano divaga su cose irrilevanti.', list: ['Una voce affascinante legata al background di un PG', 'Un lavoro promettente per il gruppo, legato a una minaccia vicina', 'Una leggenda locale collegata a qualcosa che hanno visto', 'Pettegolezzi che lasciano intuire un problema della comunità'], q: 'Chi sa cosa? Quali chiacchiere cominciano a girare sui PG?' },
      { name: 'Una Canzone per una Cena', kind: 'Passivo', text: 'Un PG può esibirsi una volta per gli avventori con un Tiro Presenza. Con un successo guadagna 1d4 manciate d’oro (2d4 con un successo critico); con un fallimento marca uno Stress.', q: 'Cosa eseguite? Cosa significa per voi quel pezzo? Quando l’avete suonato l’ultima volta davanti a una folla?' },
      { name: 'Lo Straniero Misterioso', kind: 'Azione', text: 'Rivelate uno straniero che nasconde la sua identità, appostato in un angolo in ombra.', q: 'Cosa vuole? Che impressione ha dei PG? Quali gesti o accessori lo caratterizzano?' },
      { name: 'Nuovi Arrivati', kind: 'Azione', text: 'Introducete un PNG importante che vuole assoldare il gruppo o che è legato al background di un PG.', q: 'Sapeva che i PG erano qui? Cosa vuole in questo paese?' },
      { name: 'Rissa in Taverna', kind: 'Azione', text: 'Spendete una Paura per far scoppiare una rissa nella taverna. Finché dura, un PG che prova ad attraversare la sala deve riuscire in un Tiro Agilità o Presenza o subire 1d6+2 danni fisici da un pugno vagante o un oggetto lanciato. Un PG può far scattare questo privilegio riuscendo in un tiro azione che provochi gli avventori.', q: 'Chi ha iniziato? Cosa servirà per fermarla?' },
    ],
  },
  {
    id: 'mountain-pass', name: 'Passo Montano', tier: 2, kind: 'Attraversamento',
    desc: 'Vette di pietra che bucano le nuvole, con un sentiero che si inerpica e le scavalca in una lunga serie di tornanti.',
    impulses: 'Esigere un gelido tributo di provviste e resistenza, rivelare interferenze magiche, rallentare il viaggio', difficulty: '15',
    advText: 'Bestie (Orso, Aquila Gigante, Serpente di Vetro), Teschio del Caos, Minotauro Demolitore, Cacciatore di Mortali',
    advs: ['Bear', 'Giant Eagle', 'Glass Snake', 'Chaos Skull', 'Minotaur Wrecker', 'Mortal Hunter'],
    features: [
      { name: 'Sigilli Incisi', kind: 'Passivo', text: 'Grandi segni sono incisi nella roccia. Un PG con un background o un’Esperienza adatti li riconosce come magia del tempo che rinforza i venti gelidi. Con un Tiro Conoscenza riuscito ricorda informazioni sui sigilli, forse sui loro creatori, e come dissolverli. Con un successo critico riconosce lo stile degli incantatori montanari e ha vantaggio al tiro per dissolverli.', q: 'Chi ha posto l’incantesimo? È vicino? Perché voleva rendere il tempo più ostile?' },
      { name: 'Valanga', kind: 'Azione', text: 'Spendete una Paura per scatenare una valanga. Tutti i PG sul suo percorso devono riuscire in un Tiro Reazione Agilità o Forza o essere travolti giù dal pendio; chi usa corde, chiodi o altra attrezzatura da scalata ha vantaggio. Chi fallisce viene trascinato fino a distanza Lontana, subisce 2d20 danni fisici e marca uno Stress. Chi riesce marca uno Stress.', q: 'Come provano i PG a resistere alla valanga? Come si ritrovano quando i compagni rotolano giù per la montagna?' },
      { name: 'Nido del Rapace', kind: 'Reazione', text: 'Quando i PG entrano nel territorio di caccia dei rapaci, due Aquile Giganti compaiono entro distanza Molto Lontana da un PG a scelta, vedendo nei PG delle prede.', q: 'Da quanto le aquile non trovano una preda? Hanno uova o piccoli nel nido?' },
      { name: 'Venti Gelidi', kind: 'Reazione', text: 'Conto alla Rovescia (ciclico 4). Quando i PG entrano nel passo, attivatelo. Quando scatta, tutti i personaggi che lo attraversano devono riuscire in un Tiro Reazione Forza o marcare uno Stress. Chi indossa abiti adatti al freddo estremo ha vantaggio.', q: 'Quali parti del corpo si intorpidiscono per prime? Come cercano di scaldarsi andando avanti?' },
    ],
  },
  {
    id: 'necromancers-ossuary', name: 'Ossario del Negromante', tier: 4, kind: 'Esplorazione',
    desc: 'Una cripta polverosa con una biblioteca, corridoi tortuosi e sarcofagi ovunque, schizzata del sangue di invasori sfortunati.',
    impulses: 'Confondere gli intrusi, scavare in segreti che era meglio lasciare sepolti, manifestare la non-vita, scatenare un’ondata di non morti', difficulty: '19',
    advText: 'Schiere dell’Arcinegromante (Zombi Perfetto, Legione di Zombi)',
    advs: ['Perfected Zombie', 'Zombie Legion'],
    features: [
      { name: 'Non È Luogo per i Viventi', kind: 'Passivo', text: 'Un privilegio o un’azione che toglie PF richiede di spendere una Speranza per essere usato; se costa già Speranza, il PG ne spende una in più.', q: 'Che effetto fa cercare di guarire in un luogo così ostile alla vita?' },
      { name: 'Secoli di Conoscenza', kind: 'Passivo', text: 'Un PG può esaminare biblioteca e laboratorio ed effettuare un Tiro Conoscenza per scoprire informazioni sull’arcano, sulla storia locale e sui piani del Negromante.', q: 'Quali sono i titoli dei volumi? A quale progetto sta lavorando il negromante e cosa rivela dei suoi piani?' },
      { name: 'Raffica di Ossa', kind: 'Azione', text: 'Tutti i bersagli entro distanza Ravvicinata da un punto a vostra scelta devono riuscire in un Tiro Reazione Agilità o subire 4d8+8 danni fisici dalle schegge d’osso, mentre parte dell’ossario esplode intorno a loro.', q: 'Quale antica architettura d’ossa va distrutta? Quali ossa vi restano conficcate nell’armatura?' },
      { name: 'Aura di Morte', kind: 'Azione', text: 'Una volta per scena, tirate un d4. Ogni non morto entro distanza Lontana dal Negromante può togliere tra PF e Stress un totale pari al risultato, divisi come preferisce.', q: 'Come si manifesta il nuovo vigore? Sembrano più vivi o, paradossalmente, più decomposti ma più forti?' },
      { name: 'Continuano ad Arrivare!', kind: 'Azione', text: 'Spendete una Paura per evocare 1d6 Zombi Marci, due Zombi Perfetti o una Legione di Zombi, che compaiono entro distanza Ravvicinata da un PG a scelta.', q: 'Chi erano queste persone prima di diventare pedine del negromante? Cosa resta delle loro vite?' },
    ],
  },
  {
    id: 'outpost-town', name: 'Avamposto', tier: 1, kind: 'Sociale',
    desc: 'Una piccola città ai margini di una nazione o di una regione, vicina a dungeon, tombe o altre mete per avventurieri.',
    impulses: 'Spingere i disperati verso una fine certa, lucrare su speranze logore', difficulty: '12',
    advText: 'Banditi dei Coltelli Seghettati (Stregone, Picchiatore, Lacchè, Luogotenente, Ombra, Cecchino), Ladro Mascherato, Mercante',
    advs: ['Jagged Knife Hexer', 'Jagged Knife Kneebreaker', 'Jagged Knife Lackey', 'Jagged Knife Lieutenant', 'Jagged Knife Shadow', 'Jagged Knife Sniper', 'Masked Thief', 'Merchant'],
    features: [
      { name: 'Le Voci Girano', kind: 'Passivo', text: 'Le chiacchiere sono la moneta che viaggia più veloce nel reame. Un PG può informarsi sugli eventi principali con un Tiro Presenza; cosa scopre dipende dal risultato.', list: ['Successo critico: scopre due eventi importanti e può fare una domanda su una delle voci, ricevendo una risposta sincera (anche se non sempre completa).', 'Successo con Speranza: scopre due eventi, almeno uno legato al suo background.', 'Successo con Paura: scopre una voce allarmante legata al suo background.', 'Qualsiasi fallimento: i paesani reagiscono male; marca uno Stress per scoprire una voce utile.'], q: 'Quali notizie potrebbero dare i PG ai viaggiatori curiosi? Cosa ne pensano i paesani?' },
      { name: 'Compagnia della Bussola Rotta', kind: 'Passivo', text: 'Una società di avventurieri ha qui una sede, dove gli eroi si vantano, scambiano voci, brindano a successi immaginari e tramano contro i rivali.', q: 'Di cosa si vantano gli avventurieri, e cosa credete sia vero?' },
      { name: 'Gruppo Rivale', kind: 'Passivo', text: 'C’è un altro gruppo di avventurieri, a caccia dello stesso tesoro o delle stesse piste dei PG.', q: 'Quale PG ha un legame con un membro del gruppo rivale? Si fanno avanti loro o aspettano che si muova il PG?' },
      { name: 'Sarebbe un Peccato Se Succedesse Qualcosa alla Tua Bottega', kind: 'Azione', text: 'I PG assistono mentre gli scagnozzi di un boss locale taglieggiano un emporio.', q: 'Che guai succedono se i PG intervengono?' },
      { name: 'Posto Sbagliato, Momento Sbagliato', kind: 'Reazione', text: 'Di notte, o quando il gruppo è da solo in un vicolo, potete spendere una Paura per far comparire una banda di ladri che prova a derubarli, entro distanza Ravvicinata da un PG a scelta: un Picchiatore dei Coltelli Seghettati, tanti Lacchè quanti sono i PG e un Luogotenente. Per un gruppo più numeroso aggiungete uno Stregone o un Cecchino.', q: 'Quali dettagli mostrano al gruppo che sono ex avventurieri disperati?' },
    ],
  },
  {
    id: 'pitched-battle', name: 'Battaglia Campale', tier: 3, kind: 'Evento',
    desc: 'Uno scontro immenso tra due grandi schieramenti armati.',
    impulses: 'Conquistare persone, terre e ricchezze, versare sangue per avidità e gloria', difficulty: '17',
    advText: 'Mercenari (Mercenario, Schermagliatore, Duellante Arcano, Maestro d’Armi), Forze nobiliari (Drappello di Arcieri, Coscritto, Soldato Scelto, Cavaliere del Reame)',
    advs: ['Sellsword', 'Harrier', 'Spellblade', 'Weaponmaster', 'Archer Squadron', 'Conscript', 'Elite Soldier', 'Knight of the Realm'],
    features: [
      { name: 'Alla Deriva su un Mare di Acciaio', kind: 'Passivo', text: 'Attraversare un campo di battaglia durante lo scontro è pericolosissimo. Un PG deve riuscire in un Tiro Agilità per muoversi, e con un successo arriva al massimo a distanza Ravvicinata. Se ha un avversario entro distanza di Mischia, deve marcare uno Stress per poter tentare il tiro.', q: 'I combattenti vi scambiano per nemici o vi considerano intrusi? Riuscite a distinguere amici e nemici nella mischia?' },
      { name: 'Devasta e Saccheggia', kind: 'Azione', text: 'Gli attaccanti alzano la posta appiccando un incendio, rubando qualcosa di prezioso, rapendo una persona importante o massacrando la popolazione.', q: 'Cosa c’è di prezioso qui? Chi è più vulnerabile?' },
      { name: 'Magia da Battaglia', kind: 'Azione', text: 'Spendete una Paura: un mago di uno schieramento scatena una magia distruttiva su larga scala. Scegliete un punto entro distanza Molto Lontana dal mago: tutti i bersagli entro distanza Ravvicinata da quel punto effettuano un Tiro Reazione Agilità. Chi fallisce subisce 3d12+8 danni magici e marca uno Stress.', q: 'Che forma prende l’attacco: palla di fuoco, pioggia d’acido, tempesta di lame? Quale obiettivo tattico ha, e cosa viene dopo?' },
      { name: 'Rinforzi!', kind: 'Azione', text: 'Evocate come rinforzi, entro distanza Lontana da un PG a scelta, un Cavaliere del Reame, tanti Seguaci di rango 3 quanti sono i PG e due avversari a vostra scelta. Il Cavaliere del Reame prende subito i riflettori.', q: 'Chi colpiscono per primo? In che formazione si dispongono?' },
    ],
  },
  {
    id: 'raging-river', name: 'Fiume Impetuoso', tier: 1, kind: 'Attraversamento',
    desc: 'Un fiume rapido senza ponti, abbastanza profondo da trascinare via quasi chiunque.',
    impulses: 'Impedire il passaggio, trascinare via gli impreparati, dividere la terra', difficulty: '10',
    advText: 'Bestie (Orso, Serpente di Vetro), Banditi dei Coltelli Seghettati (Stregone, Picchiatore, Lacchè, Luogotenente, Ombra, Cecchino)',
    advs: ['Bear', 'Glass Snake', 'Jagged Knife Hexer', 'Jagged Knife Kneebreaker', 'Jagged Knife Lackey', 'Jagged Knife Lieutenant', 'Jagged Knife Shadow', 'Jagged Knife Sniper'],
    features: [
      { name: 'Traversata Pericolosa', kind: 'Passivo', text: 'Per attraversare il fiume il gruppo deve completare un Conto alla Rovescia di Progresso (4). Un PG che ottiene un fallimento con Paura subisce subito l’azione “Risacca” senza che dobbiate spendere Paura.', q: 'Qualcuno dei PG ha già guadato fiumi così? Qualcuno ha paura di annegare?' },
      { name: 'Risacca', kind: 'Azione', text: 'Spendete una Paura per trascinare un PG nella corrente. Effettua un Tiro Reazione Agilità: se fallisce subisce 1d6+1 danni fisici, viene portato a valle di una distanza Ravvicinata e resta Vulnerabile finché non esce dal fiume; se riesce marca uno Stress.', q: 'Quali ninnoli giacciono sul fondo? Ci sono predatori in queste acque?' },
      { name: 'Cacciatore Paziente', kind: 'Azione', text: 'Spendete una Paura per evocare un Serpente di Vetro entro distanza Ravvicinata da un PG a scelta. Compare dentro o vicino al fiume e prende subito i riflettori per usare l’azione “Serpente Rotante”.', q: 'Quali tesori ha nella tana? Quali viaggiatori sono già caduti vittima di questo predatore?' },
    ],
  },
]

export const getEnvironment = (id: string) => ENVIRONMENTS.find(e => e.id === id)
