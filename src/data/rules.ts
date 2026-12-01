/**
 * Bigino delle regole di Daggerheart, riassunto in italiano dall'SRD.
 * Testo semplice: **grassetto** e righe che iniziano con "- " per gli elenchi.
 */
export interface RuleTopic { h: string; body: string }
export interface RuleSection { id: string; title: string; topics: RuleTopic[] }

export const RULES: RuleSection[] = [
  {
    id: 'azione', title: 'Il tiro d’azione',
    topics: [
      { h: 'Quando si tira', body: 'Si tira solo quando l’azione è difficile o rischiosa. Se riuscire è scontato o fallire non porterebbe a niente di interessante, l’azione riesce e basta.' },
      { h: 'Dadi della Dualità', body: 'Si tirano due d12, uno di **Speranza** e uno di **Paura**. Si sommano, si aggiunge il tratto e gli altri modificatori, e si confronta il totale con la **Difficoltà**.' },
      { h: 'Gli esiti', body: '- **Successo con Speranza**: riesci e guadagni 1 Speranza.\n- **Successo con Paura**: riesci ma con un costo o una complicazione; il master guadagna 1 Paura.\n- **Fallimento con Speranza**: fallisci con una conseguenza lieve, guadagni 1 Speranza e i riflettori passano al master.\n- **Fallimento con Paura**: fallisci con una conseguenza grave, il master guadagna 1 Paura e prende i riflettori.\n- **Successo critico** (i due dadi uguali): riesci automaticamente con un bonus, guadagni 1 Speranza e togli 1 Stress. Conta come «con Speranza».' },
      { h: 'Procedura', body: '- Il master indica il **tratto** (o lo indica la capacità).\n- Il master fissa la **Difficoltà** e dice cosa si rischia; può tenerla segreta.\n- Prima di tirare dichiari Esperienze, vantaggio e altri bonus.\n- Tiri e annunci «16 con Paura» o «Critico!».' },
      { h: 'Si fallisce in avanti', body: 'Ogni tiro cambia la scena: non esiste un tiro in cui «non succede niente».' },
    ],
  },
  {
    id: 'speranza', title: 'Speranza e Paura',
    topics: [
      { h: 'Speranza', body: 'Si parte con 2 Speranza, massimo **6**, e resta da una sessione all’altra. Si spende per:\n- **Aiutare un alleato**: tiri un d6 di vantaggio da aggiungere al suo tiro (se aiutano in più, conta il più alto).\n- **Usare un’Esperienza**: aggiungi il suo bonus al tiro (1 Speranza per ogni Esperienza).\n- **Tiro Combinato**: 3 Speranza, una volta per sessione.\n- **Capacità di Speranza** della classe: costano 3 Speranza.' },
      { h: 'Speranza appena guadagnata', body: 'Se usi una capacità che costa Speranza e il tiro di quell’azione è con Speranza, puoi spendere subito la Speranza appena guadagnata.' },
      { h: 'Paura', body: 'Il master guadagna 1 Paura a ogni tiro con Paura, ne può avere al massimo **12** e la conserva tra le sessioni. La spende per mosse, per dare i riflettori ad altri avversari e per i privilegi di Paura.' },
    ],
  },
  {
    id: 'vantaggio', title: 'Vantaggio e svantaggio',
    topics: [
      { h: 'Vantaggio', body: 'Tiri un **d6** in più e lo **aggiungi** al totale.' },
      { h: 'Svantaggio', body: 'Tiri un **d6** in più e lo **sottrai** dal totale.' },
      { h: 'Si annullano', body: 'Vantaggio e svantaggio si annullano uno a uno, quindi non li tiri mai insieme. Il dado di Aiutare un alleato invece si somma comunque.' },
    ],
  },
  {
    id: 'speciali', title: 'Tiri speciali',
    topics: [
      { h: 'Tiro di tratto', body: 'Un tiro d’azione con il tratto indicato, scritto come «Tiro Agilità (12)». I bonus a un tratto valgono per tutti i tiri con quel tratto, attacchi compresi.' },
      { h: 'Tiro Incantesimo', body: 'Usa il tratto da incantatore della tua sottoclasse. Se può fare danni conta anche come attacco. Gli effetti durano quanto dice la carta o finché non decidi di interromperli; il master può spendere una Paura per terminare un effetto temporaneo.' },
      { h: 'Tiro di reazione', body: 'Per evitare o resistere a un pericolo. Non genera Speranza né Paura e non si può Aiutare. Con un critico non togli Stress né guadagni Speranza, ma ignori gli effetti che ti avrebbero colpito.' },
      { h: 'Tiro di gruppo', body: 'Un personaggio guida, gli altri fanno tiri di reazione: +1 al capo per ogni reazione riuscita, −1 per ogni fallita.' },
      { h: 'Tiro Combinato', body: 'Una volta per sessione, spendendo 3 Speranza, due personaggi agiscono insieme: tirano entrambi e scelgono uno dei due risultati per tutti e due. Con Speranza guadagnano 1 Speranza a testa; con Paura il master prende 1 Paura per personaggio. Se è un attacco riuscito, i danni dei due si sommano come un unico colpo.' },
    ],
  },
  {
    id: 'combattimento', title: 'Combattimento',
    topics: [
      { h: 'Riflettori, niente iniziativa', body: 'Non ci sono turni fissi: i riflettori passano a chi la storia indica, a chi non agisce da un po’ o a chi una regola chiama in causa. Quando un PG fallisce o tira con Paura, li prende il master.' },
      { h: 'Il turno del master', body: 'Un avversario sotto i riflettori può muoversi fino a Ravvicinata e attaccare o usare un’azione, togliersi una condizione, oppure correre fino a Lontana o Molto Lontana. Il master spende Paura per dare i riflettori ad altri avversari.' },
      { h: 'Evasione', body: 'Ogni attacco contro un PG ha come Difficoltà la sua **Evasione**. Gli attacchi contro gli avversari usano la loro Difficoltà.' },
      { h: 'Danni', body: 'Con l’arma tiri tanti dadi quanta è la tua **Competenza** e aggiungi il bonus una volta sola (Competenza 2 con «d8+2» fa 2d8+2). Senz’armi: Competenza × d4. Con il tratto da incantatore, tanti dadi quanto il tratto.' },
      { h: 'Danno critico', body: 'Con un critico in attacco tiri i danni normalmente e aggiungi il **massimo** dei dadi (2d8+1 diventa 2d8+1+16).' },
      { h: 'Tipi di danno', body: '**Fisico** (armi e colpi senz’armi) o **magico** (incantesimi). Resistenza: dimezzi il danno prima delle soglie (non si cumula). Immunità: lo ignori. **Danno diretto**: non si riduce con l’Armatura.' },
      { h: 'Più bersagli, più fonti', body: 'Contro più bersagli si fa un solo tiro d’attacco e un solo tiro di danno. I danni che arrivano insieme da più fonti si sommano prima di confrontarli con le soglie.' },
    ],
  },
  {
    id: 'ferite', title: 'PF, soglie, Armatura e Stress',
    topics: [
      { h: 'Soglie di danno', body: '- Sotto la soglia **Maggiore**: segni 1 PF.\n- Da Maggiore a sotto **Grave**: 2 PF.\n- Da Grave in su: 3 PF.\n- Danno ridotto a 0 o meno: nessun PF.\nLe soglie sono quelle dell’armatura più il tuo livello. Regola facoltativa: con il doppio della soglia Grave segni 4 PF.' },
      { h: 'Armatura', body: 'Quando subisci danni puoi segnare 1 slot Armatura per abbassare la gravità di una soglia: da 3 PF a 2, da 2 a 1, da 1 a nessuno. Con Punteggio Armatura 0 non puoi farlo. Si recupera riparandola durante i riposi.' },
      { h: 'Stress', body: 'Si segna per alcune capacità o come costo deciso dal master. Con l’ultimo Stress segnato diventi **Vulnerabile** finché non ne togli almeno 1. Se devi segnare Stress ma è tutto pieno, segni 1 PF. Non puoi usare capacità che costano Stress se è tutto segnato.' },
      { h: 'L’ultimo PF', body: 'Quando segni l’ultimo Punto Ferita cadi e scegli una mossa di morte.' },
    ],
  },
  {
    id: 'distanze', title: 'Distanze e movimento',
    topics: [
      { h: 'Le distanze', body: '- **Mischia**: abbastanza vicino da toccarsi.\n- **Molto Ravvicinata**: 1,5-3 m.\n- **Ravvicinata**: 3-9 m.\n- **Lontana**: 9-30 m.\n- **Molto Lontana**: 30-90 m.\n- Oltre: fuori portata.\nLa portata di un’arma o di una carta è il massimo: puoi sempre usarla più vicino.' },
      { h: 'Muoversi sotto pressione', body: 'Quando fai un tiro d’azione in pericolo puoi spostarti fino a Ravvicinata come parte dell’azione. Per andare più lontano, o senza tirare, serve un Tiro Agilità.' },
      { h: 'Area e copertura', body: 'Gli effetti ad area colpiscono chi è entro Molto Ravvicinata da un punto. Se un ostacolo copre in parte il bersaglio, l’attacco a distanza ha svantaggio; se lo copre del tutto non c’è linea di vista.' },
    ],
  },
  {
    id: 'condizioni', title: 'Condizioni',
    topics: [
      { h: 'Nascosto', body: 'Fuori dalla vista dei nemici: i tiri contro di te hanno svantaggio. Finisce se ti vedono, se entri nella loro visuale o se attacchi.' },
      { h: 'Trattenuto', body: 'Non puoi muoverti, ma puoi agire da dove sei.' },
      { h: 'Vulnerabile', body: 'Tutti i tiri contro di te hanno vantaggio.' },
      { h: 'Temporaneo', body: 'Una condizione «temporanea» si toglie con una mossa riuscita (per un PG di solito un tiro d’azione; per un avversario basta che il master gli dia i riflettori). La stessa condizione non si somma due volte sullo stesso bersaglio.' },
    ],
  },
  {
    id: 'riposi', title: 'Riposi',
    topics: [
      { h: 'Come funzionano', body: 'Durante un riposo ognuno sceglie **due mosse** (anche la stessa due volte) e può scambiare liberamente le carte tra dotazione e riserva. Dopo tre riposi brevi di fila il successivo dev’essere lungo.' },
      { h: 'Riposo breve (circa un’ora)', body: '- **Curare le ferite**: togli 1d4 + rango PF a te o a un alleato.\n- **Liberarsi dello Stress**: togli 1d4 + rango Stress.\n- **Riparare l’armatura**: togli 1d4 + rango slot Armatura.\n- **Prepararsi**: guadagni 1 Speranza, 2 a testa se ti prepari con altri.\nSe viene interrotto non dà benefici. Il master guadagna 1d4 Paura.' },
      { h: 'Riposo lungo (qualche ora, si dorme)', body: '- Togli **tutti** i PF, **tutto** lo Stress o ripari **tutta** l’armatura.\n- **Prepararsi** come nel breve.\n- **Lavorare a un progetto**: fai avanzare il suo conto alla rovescia.\nSe viene interrotto vale come breve. Il master guadagna 1d4 + numero di PG in Paura e può far avanzare un conto alla rovescia a lungo termine.' },
      { h: 'Usi limitati', body: 'A fine riposo si ricaricano le capacità «una volta per riposo» e finiscono gli effetti «fino al prossimo riposo»; quelle «per riposo lungo» solo col riposo lungo.' },
    ],
  },
  {
    id: 'morte', title: 'Morte',
    topics: [
      { h: 'Le tre mosse di morte', body: '- **Gloria finale**: compi un’ultima azione che riesce con un critico (se il master è d’accordo), poi muori.\n- **Evitare la morte**: perdi i sensi finché un alleato non ti toglie almeno 1 PF o fino al riposo lungo, e la situazione peggiora. Tira il dado della Speranza: se fa il tuo livello o meno, ti resta una **cicatrice** (perdi per sempre uno slot Speranza).\n- **Rischiare tutto**: tira i Dadi della Dualità. Se vince la Speranza resti in piedi e togli tanti PF e Stress quanto il suo valore; se vince la Paura muori; se sono uguali togli tutti i PF e lo Stress.' },
    ],
  },
  {
    id: 'livelli', title: 'Salire di livello',
    topics: [
      { h: 'Livelli e ranghi', body: 'Si sale tutti insieme a un traguardo della storia (di solito ogni 3 sessioni). Rango 1: livello 1; rango 2: livelli 2-4; rango 3: 5-7; rango 4: 8-10.' },
      { h: 'Traguardi di rango', body: 'Ai livelli 2, 5 e 8: nuova Esperienza a +2 e +1 alla Competenza. Ai livelli 5 e 8 si cancellano anche i segni sui tratti.' },
      { h: 'A ogni livello', body: '- Scegli **due avanzamenti** del tuo rango o inferiore (+1 a due tratti, PF o Stress in più, +1 a due Esperienze, carta dominio in più, +1 Evasione, carta di sottoclasse, +1 Competenza, multiclasse).\n- **+1 a tutte le soglie** di danno.\n- Prendi una nuova **carta dominio** del tuo livello o inferiore, e puoi scambiarne una vecchia.' },
    ],
  },
  {
    id: 'varie', title: 'Oro, conti alla rovescia e altro',
    topics: [
      { h: 'Oro', body: '10 manciate fanno un sacchetto, 10 sacchetti un forziere. Si può avere al massimo 1 forziere.' },
      { h: 'Conti alla rovescia', body: 'Partono da un numero e scendono di 1 a ogni tiro d’azione; quando arrivano a 0 scatta l’effetto. Quelli di **progresso** e di **conseguenza** scendono in base all’esito:\n- Critico: progresso −3.\n- Successo con Speranza: progresso −2.\n- Successo con Paura: −1 entrambi.\n- Fallimento con Speranza: conseguenza −2.\n- Fallimento con Paura: conseguenza −3.' },
      { h: 'Arrotondamenti e ritiri', body: 'Si arrotonda sempre per eccesso e, nel dubbio, si decide a favore dei PG. Quando ritiri un dado tieni il nuovo risultato, salvo che la capacità dica altro.' },
      { h: 'La regola d’oro', body: 'Le regole servono la storia: se una regola rovina il divertimento del tavolo, il tavolo può cambiarla.' },
    ],
  },
]
