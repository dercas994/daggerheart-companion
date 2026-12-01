/**
 * Bigino delle regole di The Wildsea, riassunto con parole nostre.
 * Stesso formato del bigino di Daggerheart: **grassetto** e righe "- " per gli elenchi.
 */
import type { RuleSection } from './rules'

export const WS_RULES: RuleSection[] = [
  {
    id: 'riserva', title: 'Il tiro: la riserva di d6',
    topics: [
      { h: 'Quando si tira', body: 'Solo quando l’azione è rischiosa o dall’esito incerto. Se non c’è niente in gioco, succede e basta.' },
      { h: 'Comporre la riserva', body: '- **Specializzazione**: 1d6 se ne hai una adatta all’azione.\n- **Abilità o lingua**: tanti d6 quanti i gradi (fino a 3).\n- **Vantaggio**: 1d6, o 2d6 se i vantaggi sono più di uno. Contano ambiente, risorse, aspetti, una posizione favorevole o un compagno che aiuta.' },
      { h: 'Aiutare', body: 'Due membri della ciurma possono fare un tiro insieme scegliendo chi mette la specializzazione, chi i gradi e chi i vantaggi. Le conseguenze negative le subiscono entrambi.' },
    ],
  },
  {
    id: 'risultato', title: 'Leggere il risultato',
    topics: [
      { h: 'Il dado più alto', body: 'Conta solo il dado più alto della riserva:\n- **6, Trionfo**: successo pieno, nessun inconveniente. Di solito segni o ripulisci una casella.\n- **4-5, Conflitto**: ci riesci, ma con un prezzo. Spesso segni o ripulisci una casella.\n- **1-3, Disastro**: fallisci e qualcosa si complica. Di solito niente caselle.' },
      { h: 'Svolta (doppi)', body: 'Se due dadi mostrano lo stesso numero c’è una **svolta**: un piccolo imprevisto, di solito utile, proposto da chiunque al tavolo. La Lucciola ha l’ultima parola. Tripli e oltre contano come doppi.' },
      { h: 'Riduzione', body: 'Dopo il tiro togli dalla riserva tanti dadi quanto la riduzione, **partendo dai più alti**. Nasce da:\n- **Difficoltà**: la Lucciola ti dice se l’azione è particolarmente dura.\n- **Precisione**: 1 dado per mirare a un punto preciso. Si dichiara prima di tirare.\n- **Impatto**: per colpire più forte. Si dichiara prima di tirare.\nSe la riduzione toglie tutti i dadi, il risultato è un disastro.' },
      { h: 'Impatto', body: '- **Limitato**: effetto ridotto, segni meno caselle.\n- **Normale**: quasi tutte le azioni, segni una casella.\n- **Superiore**: una casella in più.\n- **Totale**: potenza devastante (artiglieria navale), riempi un intero tracciato.' },
    ],
  },
  {
    id: 'combattimento', title: 'Combattimento',
    topics: [
      { h: 'Riflettore', body: 'L’ordine lo detta la narrazione. Puoi prendere il riflettore a un altro giocatore solo se è d’accordo, e alla fine dell’azione torna a lui.' },
      { h: 'Attaccare', body: 'Di solito scegli se infliggere un danno (e su quale tracciato) o un effetto, a volte entrambi. Un attacco segna 1 casella; un impatto maggiore o un tipo di danno più efficace ne segna una in più.\n- **Trionfo**: colpo pieno, danni e forse un effetto.\n- **Conflitto**: danni, ma puoi subire un danno, un effetto o perdere una risorsa.\n- **Disastro**: mancato o senza effetto, e subisci di sicuro qualcosa.\n- **Svolta o critico**: effetto inatteso, impatto aumentato.' },
      { h: 'Difendersi', body: 'Tirano i giocatori, gli avversari non tirano per attaccare.\n- **Trionfo**: eviti la minaccia.\n- **Conflitto**: eviti il peggio ma subisci un danno o un effetto.\n- **Disastro**: subisci il danno, forse un effetto, o perdi una risorsa.\n- **Svolta o contrattacco**: puoi ferire l’avversario, se è a portata.' },
      { h: 'Portata', body: '**Ravvicinato (RAV)** o **A distanza (AD)**. Usare un’arma a distanza da vicino, o viceversa, impone una riduzione.' },
      { h: 'Tipi di danno', body: 'Contundente, Tagliente, Perforante, Trinciante, Lacerante, Tossico, Acido, Esplosivo, Elettrico, Gelido, Salino, Incenerente.' },
      { h: 'Resistenza, immunità, debolezza', body: '- **Resistenza**: riduce il danno (di due dai navigaselva, di uno dai pericoli) e può attenuare una ferita.\n- **Immunità**: protezione totale.\n- **Debolezza**: aumenta il danno (di uno) e le ferite possono essere peggiori.\nDue resistenze allo stesso tipo fanno un’immunità; immunità più debolezza fanno una resistenza; debolezza e resistenza si annullano.' },
      { h: 'Ferite', body: 'Le danno pericoli, malattie e i colpi più pesanti. Sono **tracciati temporanei** e possono imporre riduzioni, toglierti un senso o un’abilità, o rendere più rischiose certe azioni.' },
    ],
  },
  {
    id: 'aspetti', title: 'Aspetti e tracciati',
    topics: [
      { h: 'Aspetti', body: 'Hanno un nome, un tipo (**tratto**, **attrezzatura** o **famiglio**), un tracciato e una regola speciale. Si segnano con **/** quando subisci danni, con **X** quando la casella si brucia. Alcuni si segnano volontariamente per attivare la loro regola. Massimo sette aspetti, senza contare quelli temporanei.' },
      { h: 'La minaccia della morte', body: 'In Wildsea la morte è una scelta narrativa, non un conto di caselle. Diventa un’opzione con una ferita molto grave, quando i tracciati sono pieni e non puoi più segnare danni, o in una situazione senza via d’uscita. Valuta anche una fine ambigua (disperso, rapito) o una ferita grave, e parlane con la Lucciola.' },
      { h: 'Tracciati temporanei', body: 'Bonus, ferite, progetti e simili: hanno nome, caselle e un effetto, e spariscono quando servono o vengono curati.' },
    ],
  },
  {
    id: 'fardello', title: 'Fardelli, motivazioni, avanzamenti',
    topics: [
      { h: 'Fardello', body: 'Tre fardelli, ognuno con due caselle. Ne segni una dopo un evento sconvolgente, un orrore, un’azione contro la tua volontà. Quando agisci **contro** il tuo fardello subisci una riduzione pari alle caselle segnate. Con entrambe le caselle segnate, il fardello guida le tue scelte.' },
      { h: 'Ripulire il fardello', body: '- Soddisfacendo una motivazione.\n- Assistendo a una meraviglia del mare (una o due caselle).\n- Riposando in porto, di solito spendendo risorse.\n- Con le cure di un chirurgo.' },
      { h: 'Motivazioni', body: 'Tre motivazioni. Quando ne soddisfi una, o ci vai vicino, scegli:\n- Ottenere un sussurro.\n- Cancellare una casella del fardello.\n- Un avanzamento minore (una volta a sessione).\n- Un avanzamento maggiore, sostituendo la motivazione con una nuova (una volta a sessione).' },
      { h: 'Avanzamenti', body: 'Sono brevi frasi legate all’evento che li ha causati («Sopravvissuto al Crollo»). Un **minore** al massimo una volta a sessione, un **maggiore** una volta per arco narrativo.' },
      { h: 'Migliorare il personaggio', body: 'Si apre un progetto in un montaggio e lo si riempie spendendo avanzamenti: un minore segna 1 casella, un maggiore 3 (fino a tre minori alla volta, se hanno senso insieme).\n- **Progetto da 3**: una casella in più a un aspetto, sviluppare un aspetto, un grado in un’abilità o in una lingua.\n- **Progetto da 6**: un nuovo aspetto, oppure combinare due aspetti.' },
    ],
  },
  {
    id: 'montaggio', title: 'Montaggio e risorse',
    topics: [
      { h: 'Montaggio', body: 'La narrazione si condensa in **compiti**. Le risorse richieste contano ancora come vantaggio, e si può aiutare.' },
      { h: 'Esplorazione', body: 'Seguire qualcuno, trovare luoghi, ascoltare voci, scoprire percorsi. Si usano abilità diverse.' },
      { h: 'Acquisizione', body: '- **Rovistaggio**: materiali di recupero.\n- **Caccia** e **Raccolta**: campioni.\nTrionfo, una risorsa integra; conflitto, una risorsa con etichetta negativa; disastro, niente o rovinata; svolta, un’etichetta unica o positiva.' },
      { h: 'Creazione', body: 'Si combinano risorse per creare aspetti temporanei:\n- **Cucina**: 2 campioni, un pasto con proprietà.\n- **Miscelazione**: 2 risorse qualsiasi, una pozione.\n- **Artigianato**: 2 materiali di recupero, un’attrezzatura temporanea.\nTrionfo, aspetto da 2 caselle; conflitto, aspetto da 2 con un difetto; disastro, una curiosità senza bonus; svolta, un piccolo bonus in più.' },
      { h: 'Riposo', body: 'Serve una risorsa o un luogo sicuro (in porto non si tira, ma si spendono più risorse).\n- **Guarigione** (un campione): tratti o famigli animali.\n- **Riparazione** (un materiale di recupero): attrezzature o famigli meccanici.\n- **Rilassarsi** (un sussurro): il fardello.\nTrionfo, ripulisci due caselle; conflitto, una; disastro, ne segni una in più; svolta, non consumi la risorsa.' },
      { h: 'Progetti', body: 'Attività troppo lunghe per un’azione: si segnano con il tempo, con i tiri, con le risorse e con l’aiuto degli altri.' },
      { h: 'Etichette delle risorse', body: 'Esempi: Robusto (ripulisce una casella in più), Decorato (vale di più), Rotto, Puro o Curativo, Cimelio, Marcio, Echeggiante (un sussurro usabile due volte), Affamato, Sbiadita, Dettagliata, Pre-Verdeggiante.' },
    ],
  },
  {
    id: 'viaggio', title: 'Viaggio',
    topics: [
      { h: 'Sequenza', body: '- **Partenza**: destinazione, preparativi, magari un montaggio.\n- **Progresso e incontri**: la ciurma si divide tra le postazioni; la Lucciola segna in segreto i tracciati di viaggio.\n- **Arrivo**: quando il tracciato Progresso è pieno.' },
      { h: 'Tracciati di viaggio', body: '- **Progresso**: pieno, siete arrivati.\n- **Rischio**: pieno, un nemico potente raggiunge la nave.\n- **Mappa**: pieno, ottenete una carta nautica della zona.\n- **Insurrezione**: pieno, la ciurma rischia l’ammutinamento.' },
      { h: 'Al Timone (obbligatoria)', body: '- **Seguire la rotta**: 1 casella di Progresso, e potete scegliere se affrontare o evitare l’incontro.\n- **Avanti tutta**: 2 caselle di Progresso, ma l’incontro arriva o lo evitate danneggiandovi.\n- **Gettare l’ancora**: niente Progresso, la ciurma si riposa o fa un montaggio.\n- **Terreni accidentati**: possono richiedere un tiro su un tracciato base.' },
      { h: 'Di Vedetta (obbligatoria)', body: '- **Effettuare una scoperta**: unisci una carta nautica e un sussurro, li consumi e ne interpreti il significato.\n- **Vigilare sulle onde**: tiro Vedetta. 6 Quiete (riunioni, storie, canti, riflessione), 4-5 Ordine (navi, avamposti, relitti, naufraghi), 1-3 Natura (meteo, meraviglie, orrori, natura selvaggia).' },
      { h: 'Postazioni facoltative', body: '- **Lettura delle carte**: chi disegna la carta fa avanzare il tracciato Mappa.\n- **Meteo**: 1d6, 6 cieli tersi, 4-5 stabile, 1-3 precipitazioni o fenomeni strani.\n- **Sala macchine**: calibrare, sovraccaricare (più impatto o Progresso, consumando una risorsa) o smorzare il motore (più silenzio).' },
      { h: 'Minaccia', body: 'La Lucciola tira in segreto 1d6 (2d6 tenendo il più alto se avete una carta nautica della zona): 6 un’opportunità senza pericoli, 4-5 pericolo con un guadagno utile, 1-3 pericolo immediato e poco guadagno. Di solito dà qualche indizio.' },
      { h: 'Incontri', body: 'Si possono evitare (a volte con un tiro sul tracciato base) o affrontare: una **decisione** tra opzioni date dalla Lucciola, una **sfida** per la nave, oppure una **scena** quando si sbarca.' },
    ],
  },
  {
    id: 'nave', title: 'La nave',
    topics: [
      { h: 'Tracciati base', body: 'Sei tracciati: **Armatura**, **Furtività**, **Guarnizioni**, **Manovrabilità**, **Rostro**, **Velocità**. Per un tiro su un tracciato base si tirano tanti d6 quante le caselle **non segnate**.' },
      { h: 'Tiro su tracciato base', body: '- **Trionfo**: superate l’ostacolo senza danni.\n- **Conflitto**: ce la fate, ma il tracciato subisce un danno.\n- **Disastro**: non ce la fate e il tracciato subisce un danno.\n- **Svolta**: un evento inatteso.' },
      { h: 'Danni alla nave', body: 'Un danno segna una casella su un tracciato base, che quindi tira un dado in meno la volta successiva. Si ripara con risorse, tempo e porti.' },
      { h: 'Design e moduli', body: 'La nave nasce dal **design** (taglia, profilo, scafo, mordente, motore) e dai **moduli** (funzioni, aggiuntivi, cabine, armamenti, battistrada), che modificano i tracciati base. Poi si aggiungono ciurma, carico, passeggeri e reputazione.' },
    ],
  },
]
