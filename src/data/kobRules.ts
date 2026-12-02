/** Bigino di Kids on Brooms, riassunto con parole nostre: per i casi dubbi fa fede il manuale. */
import type { RuleSection } from './rules'
import { DIFFICOLTA, FERITE, GRADI, SPELL, STATS } from '../lib/kob'

export const KB_RULES: RuleSection[] = [
  {
    id: 'gioco', title: 'Come si gioca',
    topics: [
      { h: 'In breve', body: 'Siete streghe e maghi (studenti, professori, custodi) in una scuola di magia piena di segreti. Il master guida le scene, ma la storia si racconta insieme: spesso è lui a chiedere a voi cosa c’è dietro una porta. Va benissimo per una serata sola.' },
      { h: 'Prima di giocare', body: 'Si fa al tavolo, nella scheda **Scuola**:\n- confini: cosa evitare e cosa tenere fuori scena;\n- il tono, serio o scherzoso;\n- la scuola: nome, dove si trova, chi la dirige, il passatempo preferito, i luoghi e le lezioni insolite;\n- un evento della sua storia e una diceria a testa;\n- i personaggi, poi le domande su chi conosce chi.' },
      { h: 'Sicurezza durante il gioco', body: 'Chiunque può dire **indietro** (rifacciamo la scena diversamente), **pausa** (fermiamoci un attimo) o **avanti veloce** (succede, ma non la raccontiamo). Non si chiede il perché.' },
    ],
  },
  {
    id: 'caratteristiche', title: 'Caratteristiche e dadi',
    topics: [
      { h: 'Le sei caratteristiche', body: STATS.map(s => `- **${s.name}**: ${s.what}.`).join('\n') },
      { h: 'I dadi', body: 'Ogni caratteristica ha un dado, dal **d20** (straordinario) al **d4** (pessimo), passando per d12, d10, d8 e d6. Il tipo che scegli decide quale va dove.' },
      { h: 'I gradi', body: GRADI.map(g => `- **${g.name}** (${g.age}): ${g.freeNote}`).join('\n') },
    ],
  },
  {
    id: 'prove', title: 'Le prove',
    topics: [
      { h: 'Come funziona', body: 'Il master dice la difficoltà, tu tiri il dado della caratteristica e aggiungi i bonus. Se arrivi alla difficoltà, riesci.' },
      { h: 'Quanto è difficile', body: DIFFICOLTA.map(d => `- **${d.label}**: ${d.text}`).join('\n') },
      { h: 'Colpo di Fortuna', body: 'Se il dado fa il massimo e non basta ancora, lo ritiri e sommi. Si continua finché esce il massimo e non sei arrivato, ma ci si ferma appena raggiungi la difficoltà. I bonus si aggiungono dopo e non fanno scattare il Colpo di Fortuna. Raccontatelo come un colpo di fortuna vero.' },
      { h: 'Azione Pensata', body: 'Hai tempo e condizioni buone: puoi **non tirare** e prendere metà del dado (un d20 vale 10). Gli amici possono aiutarti spendendo i loro Segnalini Avversità, raccontando come.' },
      { h: 'Decisione Avventata', body: 'Di fretta, sotto pressione: si tira per forza e gli altri non possono aiutarti con i segnalini. Se va male, il master dovrebbe essere meno severo che con un’Azione Pensata fallita.' },
      { h: 'Chi racconta', body: 'Di solito i successi li racconti tu, i fallimenti il master. Più grande lo scarto, più grande la conseguenza: un fallimento di poco dura un minuto, uno di 15 o più cambia la storia. Un fallimento deve comunque far andare avanti la storia.' },
    ],
  },
  {
    id: 'segnalini', title: 'Segnalini Avversità e paure',
    topics: [
      { h: 'Segnalini Avversità', body: 'Inizi con **3**. Ogni prova fallita te ne dà uno. Ognuno vale **+1** a un tiro (tuo, o di un amico in un’Azione Pensata) e servono anche per attivare molti pregi. Fallire all’inizio, insomma, conviene.' },
      { h: 'Affrontare la paura', body: 'Quando hai davanti la tua paura:\n- solo Decisioni Avventate;\n- non puoi spendere segnalini per aiutare gli amici;\n- da 0 a **−3** a tutte le prove, a seconda di quanto è presente e opprimente.\nCon il permesso del master (o il pregio Eroico) puoi spendere un segnalino per ogni punto di penalità e ignorare la paura per il resto della scena.' },
    ],
  },
  {
    id: 'magia', title: 'La magia',
    topics: [
      { h: 'Prova di magia', body: 'Descrivi cosa vuoi fare; il master sceglie la caratteristica e ti dice la difficoltà **prima** del tiro. Tiri il dado della caratteristica più un **d4 di magia**, con i bonus di grado, bacchetta e pregi. Si tira sempre di getto: niente metà del dado.' },
      { h: 'Che caratteristica', body: STATS.map(s => `- **${s.name}**: ${s.magic}.`).join('\n') },
      { h: 'Difficoltà dell’incantesimo', body: `Si sommano quattro voci:\n- **Effetto**: ${SPELL.intensita.map(o => `${o.name} +${o.v}`).join(', ')}\n- **Raggio**: ${SPELL.raggio.map(o => `${o.name} +${o.v}`).join(', ')}\n- **Durata**: ${SPELL.durata.map(o => `${o.name} +${o.v}`).join(', ')}\n- **Esperienza**: ${SPELL.esperienza.map(o => `${o.name} +${o.v}`).join(', ')}` },
      { h: 'Come va a finire', body: 'Se riesce, fa esattamente quello che volevi (superare di tanto non dà extra, solo stile). Se fallisce di poco non succede nulla; più grande lo scarto, più pericoloso lo scoppio di magia: dal piccolo imbarazzo all’incantesimo che colpisce il bersaglio sbagliato, fino al disastro.' },
      { h: 'Magia sulle persone', body: 'Usare la magia contro chi non è d’accordo è una delle cose peggiori che un mago possa fare: espulsione, Concilio per l’Uso Etico della Magia, poteri tolti. Chi uccide per qualcosa che non sia difendersi diventa un PNG. Per lanciare un incantesimo su chi non vuole, tirate entrambi lo stesso incantesimo e si guarda la tabella delle ferite.' },
      { h: 'Pozioni', body: 'Con tempo e un laboratorio: descrivi effetto e durata, il master dà la difficoltà (+5 senza gli ingredienti) e magari altre richieste (un ingrediente raro, tante ore, la fatica di una giornata). Si tira come Decisione Avventata, salvo pozioni che conosci bene.' },
    ],
  },
  {
    id: 'scontri', title: 'Scontri e ferite',
    topics: [
      { h: 'Come si combatte', body: 'Un tiro contrapposto: la **Lotta** di chi attacca contro la **Grinta** (se resisti) o la **Fuga** (se schivi o scappi) di chi si difende. Ma ci sono altri modi: Simpatia per convincerlo, Corpo per incassare, Fuga per andarsene. Tra due personaggi giocanti, solo se tutti e due i giocatori sono d’accordo.' },
      { h: 'Le ferite', body: 'Non ci sono punti ferita: conta la differenza tra i due tiri.\n' + FERITE.map(f => `- **${f.min <= 0 ? 'Difesa più alta' : f.max > 100 ? `+${f.min} o più` : `+${f.min}-${f.max}`}, ${f.name}**: ${f.text}`).join('\n') },
      { h: 'Duelli sorvegliati', body: 'Nei duelli con un insegnante esperto che controlla, ogni ferita si conta come se l’attaccante avesse superato la difesa al massimo di 3.' },
    ],
  },
  {
    id: 'personaggi', title: 'Bacchette, scope e famigli',
    topics: [
      { h: 'Bacchetta', body: 'Legno e nucleo danno ciascuno **+1** a un tipo di magia diverso. Raccontate da dove viene: chi l’ha scelta, cosa vuol dire per voi.' },
      { h: 'Scopa', body: 'Ogni modello ha un vantaggio, ma vale solo mentre ci sei sopra. E farsi vedere a volare rivela a tutti che fai magie.' },
      { h: 'Famiglio', body: 'Un animale piccolo che rispecchia una parte di te. Ci comunichi col pensiero, in un modo limitato: può fare piccoli compiti, l’esito lo decide il master senza tirare.' },
      { h: 'Borsa', body: 'Ci stanno le cose piccole, compresse dalla magia. E anche i vantaggi che ti porti dietro, come un cognome importante.' },
    ],
  },
  {
    id: 'campagna', title: 'Giocare più sessioni',
    topics: [
      { h: 'La coda', body: 'Se passa del tempo tra una sessione e l’altra, ognuno racconta come gli eventi lo hanno cambiato nelle settimane dopo.' },
      { h: 'Cambiare', body: 'A fine sessione parlate di cosa è cambiato nei personaggi e nei loro legami: guadagni e perdite dovrebbero bilanciarsi.' },
      { h: 'Lezioni e Meriti', body: 'Ognuno segue tre lezioni. A fine sessione, se il master è d’accordo, prendi fino a due Meriti (al massimo uno per lezione) nelle materie che hai usato. Con 2 Meriti in una lezione ottieni “Preparato in” un suo tipo di magia (+1), con 6 “Competente in” (+3), con 10 “Maestro in” (+5).' },
    ],
  },
]
