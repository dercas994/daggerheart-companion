/** Bigino di Totem, riassunto con parole nostre. */
import type { RuleSection } from './rules'
import { ARCHETIPI, FASI, FINALI, TOTEMS } from '../lib/totem'

export const TT_RULES: RuleSection[] = [
  {
    id: 'gioco', title: 'Come si gioca',
    topics: [
      { h: 'In breve', body: 'Il master è uno **Spirito** intrappolato nel nostro mondo; i giocatori sono **Cercatori** che vogliono capirne la tragedia e liberare il Luogo Infestato sciogliendo i suoi **3 Nodi**. Una serata, 2-3 ore, da 2 a 6 persone.' },
      { h: 'Serve', body: '- Un foglio per disegnare la **Mappa** del Luogo Infestato, insieme.\n- La **Moneta del Destino** (qui nell’app).\n- Un nastro da tagliare per i Nodi (qui li assegna lo Spirito).\n- La **Tavoletta degli Spiriti** (qui è condivisa sugli schermi).' },
      { h: 'Il turno', body: 'A giro, ogni Cercatore racconta per un paio di minuti cosa fa e cosa percepisce in uno **Spazio Rivelato**, senza aggiungere niente di soprannaturale (quello è dello Spirito) e senza negare quanto detto dagli altri. Poi disegna lo Spazio sulla Mappa, in modo semplice.' },
      { h: 'Cosa fa lo Spirito', body: 'Alla fine di ogni turno può:\n- mettere presenze ed elementi, normali o soprannaturali, negli Spazi Rivelati;\n- chiedere una **Prova** a uno o più Cercatori;\n- rivelare un **Nodo**.\nLo Spirito non vince e non perde: guida una storia dell’orrore.' },
      { h: 'Interagire tra Cercatori', body: '- Nel tuo turno puoi fare una sola domanda breve a un compagno o a un personaggio.\n- Se agisci su un compagno descrivi il tentativo, non l’esito.\n- Per reagire all’azione di un altro, nel tuo turno fai una Prova: se riesce racconti tu, se fallisce racconta l’altro.' },
    ],
  },
  {
    id: 'prove', title: 'Prove e Traumi',
    topics: [
      { h: 'La Moneta del Destino', body: 'Prima del lancio si decide quale lato è **fatale**. Se esce l’altro, la Prova riesce: l’ostacolo è superato e lo Spirito può dare indizi o risorse. Se esce il lato fatale, lo Spirito può dare un **Trauma**, negare informazioni, aggiungere ostacoli o presenze, distruggere oggetti.' },
      { h: 'Si trova comunque', body: 'Un fallimento orienta la storia, non la blocca: i Nodi e gli indizi fondamentali si scoprono anche quando la Prova va male.' },
      { h: 'Traumi', body: 'Un Cercatore regge **3 Traumi** (il Veterano 4). Sono malus decisi dallo Spirito o dai poteri del Totem: fobie, ossessioni, ferite, perdita della caratteristica speciale, possessione, morte.' },
      { h: 'Dopo l’ultimo Trauma', body: '- **Posseduto**: nei tuoi turni obbedisci allo Spirito, oppure tenti una Prova per resistere, pagando un prezzo (rompere un oggetto, ferirti, chiuderti da qualche parte). Gli altri ti salvano sciogliendo i Nodi.\n- **Morto**: diventi un **Fantasma**. Mantieni le ferite fisiche, non quelle mentali, perdi la caratteristica speciale ma puoi ancora aiutare: per farti vedere, toccare o sentire serve una Prova.' },
    ],
  },
  {
    id: 'fasi', title: 'Le tre Fasi',
    topics: [
      ...FASI.map(f => ({ h: `${f.id}. ${f.name}`, body: f.text })),
      { h: 'I Nodi', body: 'Un Nodo è un oggetto, una visione o un fatto che lega lo Spirito al mondo: un evento, il suo passato, un legame con i Cercatori. Chi lo trova lo riceve e fa una Prova: in base all’esito lo Spirito può dire qualcosa su come scioglierlo. Lo può sciogliere anche un altro Cercatore.' },
      { h: 'Sciogliere i Nodi', body: 'Bisogna capire il loro significato nella storia dello Spirito e agire di conseguenza: un rituale, una rivelazione, azioni di Cercatori diversi con le loro caratteristiche speciali.' },
      { h: 'Il Finale', body: FINALI.map(f => `- **${f.n} Nodi sciolti, ${f.name}**: ${f.text}`).join('\n') },
    ],
  },
  {
    id: 'cercatori', title: 'I Cercatori',
    topics: [
      { h: 'Creare il Cercatore', body: 'Scegli un archetipo, dai un nome e rispondi alle domande: background, relazione con il Luogo Infestato, scopo della Ricerca, oggetti (ne bastano 3). Gli altri giocatori non guardano la tua scheda; lo Spirito sì, per costruire i Nodi.' },
      ...ARCHETIPI.map(a => ({ h: a.name, body: `${a.who}\n**${a.when}.** ${a.power}` })),
    ],
  },
  {
    id: 'totem', title: 'I Totem degli Spiriti',
    topics: TOTEMS.map(t => ({ h: t.name, body: `${t.nature}\n${t.powers.map(p => `- **${p.name}** (${p.freq === 'sempre' ? 'quando vuole' : p.freq === 'fase' ? 'una volta per Fase' : 'una volta per avventura'}): ${p.text}`).join('\n')}` })),
  },
  {
    id: 'tavoletta', title: 'La Tavoletta degli Spiriti',
    topics: [
      { h: 'Parlare con lo Spirito', body: 'Quando il Medium interroga lo Spirito, la risposta arriva lettera per lettera sulla Tavoletta. Fate appoggiare le dita a tutti i Cercatori nello stesso Spazio: lo Spirito sta parlando.' },
      { h: 'Il timer dello Spirito', body: 'Nella Catarsi la planchette può scendere sui numeri, a ogni round o quando vuole lo Spirito, per scandire il tempo che resta prima che fugga o uccida.' },
      { h: 'Sicurezza', body: 'Prima di iniziare concordate **Linee** (temi esclusi) e **Veli** (temi da non descrivere nel dettaglio) e un segno per chiedere di riformulare. Alla fine, parlatene insieme.' },
    ],
  },
]
