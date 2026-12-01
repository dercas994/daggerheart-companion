import { useState } from 'react'
import { useApp } from '../App'
import { PRIVACY_CONTACT, PRIVACY_DATE, PRIVACY_OWNER, PRIVACY_VERSION } from '../lib/privacy'
import { ErrorLine, Sheet, useAsync, useToast } from './ui'

/** Testo dell'informativa sul trattamento dei dati personali (art. 13 GDPR). */
export function PrivacyText() {
  return (
    <div className="privacy-text">
      <p className="hint">Versione del {PRIVACY_DATE}</p>
      <p>GdR Companion è un’app amatoriale, senza scopo di lucro, per giocare di ruolo con il proprio gruppo. Questa informativa spiega quali dati raccoglie, perché e quali sono i tuoi diritti, come previsto dal Regolamento UE 2016/679 (GDPR).</p>

      <h3>Chi è il titolare</h3>
      <p>Il titolare del trattamento è {PRIVACY_OWNER}, che gestisce l’app a titolo personale. Per qualsiasi richiesta sui tuoi dati scrivi a <a href={`mailto:${PRIVACY_CONTACT}`}>{PRIVACY_CONTACT}</a>.</p>

      <h3>Quali dati raccogliamo</h3>
      <ul>
        <li><b>Account</b>: email, password (conservata solo in forma cifrata, nessuno può leggerla), nome visibile al tavolo, data di registrazione e codice invito usato.</li>
        <li><b>Contenuti di gioco</b>: personaggi, campagne, tiri di dado, appunti del master, scontri, bozze dei personaggi, cronache e messaggi che scrivi nell’app.</li>
        <li><b>Immagini e file</b> che carichi: ritratti, stemmi delle campagne, immagini e musiche della galleria.</li>
        <li><b>Dati tecnici</b>: i server che ospitano l’app registrano indirizzo IP, data e ora delle richieste per motivi di sicurezza e funzionamento.</li>
      </ul>
      <p>Non chiediamo dati sensibili. Evita di scriverne nelle schede e negli appunti.</p>

      <h3>Perché li usiamo</h3>
      <ul>
        <li>Per farti usare l’app: creare l’account, salvare i personaggi, condividere le campagne con il tuo gruppo. La base giuridica è l’esecuzione del servizio che richiedi (art. 6.1.b GDPR).</li>
        <li>Per la sicurezza dell’app e per evitare abusi, ad esempio con la registrazione su invito. La base giuridica è il legittimo interesse del titolare (art. 6.1.f GDPR).</li>
      </ul>
      <p>Non usiamo i tuoi dati per pubblicità, non li vendiamo e non facciamo profilazione.</p>

      <h3>Chi li vede</h3>
      <ul>
        <li>Gli altri membri delle campagne a cui partecipi vedono il tuo nome al tavolo, i tuoi personaggi, i tiri e ciò che condividi in quella campagna. Gli appunti del master li vede solo il master.</li>
        <li>I ritratti e le immagini caricate sono raggiungibili da chiunque abbia il loro indirizzo web, anche senza account.</li>
        <li>L’amministratore dell’app vede l’elenco degli account (nome, email, ultimo accesso) e gli inviti usati.</li>
      </ul>

      <h3>Fornitori di servizi</h3>
      <ul>
        <li><b>Supabase</b> (database, account e file), con server nell’Unione Europea (Irlanda).</li>
        <li><b>GitHub Pages</b> (GitHub Inc., USA), che pubblica le pagine dell’app. Il trasferimento verso gli Stati Uniti è coperto dalle clausole contrattuali standard e dal EU-US Data Privacy Framework.</li>
        <li>Se un master aggiunge alla galleria file condivisi da <b>Google Drive</b>, quando li apri il tuo dispositivo li scarica dai server di Google.</li>
      </ul>
      <p>I caratteri tipografici sono ospitati insieme all’app: non vengono caricati da server esterni.</p>

      <h3>Cookie e memoria del dispositivo</h3>
      <p>L’app non usa cookie di profilazione né strumenti di statistica. Salva nel tuo browser solo ciò che serve a funzionare (la sessione di accesso e alcune preferenze), quindi non serve un consenso apposito.</p>
      <p>La pagina demo (senza registrazione) non manda nulla al server: personaggi e partite di prova restano solo nel browser di chi la usa e vengono cancellati quando la demo viene chiusa o azzerata, oppure con “Ricomincia”.</p>

      <h3>Per quanto tempo</h3>
      <p>I dati restano finché hai l’account. Le bozze dei personaggi si cancellano da sole dopo 7 giorni senza modifiche. Quando elimini l’account, cancelliamo subito profilo, personaggi, tiri, appunti e ritratti; i registri tecnici dei fornitori si cancellano entro i loro tempi standard (in genere pochi giorni o settimane).</p>

      <h3>I tuoi diritti</h3>
      <p>Puoi chiedere di accedere ai tuoi dati, correggerli, cancellarli, limitarne l’uso, opporti al trattamento e riceverli in un formato leggibile (portabilità). Dalla sezione Account puoi già scaricare i tuoi dati ed eliminare l’account da solo. Per il resto scrivi a {PRIVACY_CONTACT}. Se pensi che i tuoi dati siano trattati in modo scorretto puoi rivolgerti al Garante per la protezione dei dati personali (<a href="https://www.garanteprivacy.it" target="_blank" rel="noreferrer">garanteprivacy.it</a>).</p>

      <h3>Età minima</h3>
      <p>Per registrarti devi avere almeno 14 anni. Sotto questa età serve il consenso di chi esercita la responsabilità genitoriale.</p>

      <h3>Modifiche</h3>
      <p>Se questa informativa cambia, te lo segnaliamo nell’app al primo accesso.</p>
    </div>
  )
}

/** Pagina pubblica dell'informativa (raggiungibile anche senza account). */
export function PrivacyPage() {
  return (
    <main className="page privacy-page">
      <a className="link-btn" href="#/" onClick={e => { if (history.length > 1) { e.preventDefault(); history.back() } }}>‹ Indietro</a>
      <h1>Informativa privacy</h1>
      <PrivacyText />
    </main>
  )
}

/**
 * Per chi si era registrato prima dell'informativa (o quando cambia versione):
 * un avviso una volta sola, che non blocca l'uso dell'app.
 */
export function PrivacyNotice() {
  const { be, user, setUser } = useApp()
  const [open, setOpen] = useState(true)
  const [read, setRead] = useState(false)
  if (user.privacy_version === undefined || user.privacy_version === PRIVACY_VERSION || !open) return null
  const accept = () => {
    setOpen(false)
    be.acceptPrivacy(PRIVACY_VERSION).then(() => setUser({ ...user, privacy_version: PRIVACY_VERSION })).catch(() => {})
  }
  return (
    <Sheet open onClose={() => setOpen(false)} title="Informativa privacy" wide>
      {!read ? (
        <>
          <p>Abbiamo pubblicato l’informativa su come GdR Companion tratta i tuoi dati: cosa salva, chi lo vede e come scaricare o cancellare tutto quando vuoi.</p>
          <p className="hint">Per te non cambia niente: account, personaggi e campagne restano come sono.</p>
          <div className="btn-row">
            <button className="btn btn-primary" onClick={accept}>Ho capito</button>
            <button className="btn btn-ghost" onClick={() => setRead(true)}>Leggi l’informativa</button>
          </div>
        </>
      ) : (
        <>
          <PrivacyText />
          <div className="btn-row"><button className="btn btn-primary" onClick={accept}>Ho letto</button></div>
        </>
      )}
    </Sheet>
  )
}

/** Nella sezione Account: informativa, scarica i dati, elimina l'account. */
export function MyData() {
  const { be, user } = useApp()
  const toast = useToast()
  const [policy, setPolicy] = useState(false)
  const [del, setDel] = useState(false)
  const [word, setWord] = useState('')
  const exp = useAsync()
  const rm = useAsync()
  async function download() {
    const data = await exp.run(() => be.exportMyData())
    if (!data) return
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `gdr-companion-${user.display_name.replace(/\W+/g, '-') || 'dati'}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    toast({ text: 'Dati scaricati' })
  }
  return (
    <section className="my-data">
      <h3>Privacy e dati</h3>
      <div className="btn-row">
        <button className="btn btn-ghost small" onClick={() => setPolicy(true)}>Leggi l’informativa</button>
        <button className="btn btn-ghost small" disabled={exp.busy} onClick={download}>Scarica i miei dati</button>
        <button className="btn btn-ghost small danger-text" onClick={() => setDel(true)}>Elimina il mio account</button>
      </div>
      <ErrorLine error={exp.error} />
      <Sheet open={policy} onClose={() => setPolicy(false)} title="Informativa privacy" wide><PrivacyText /></Sheet>
      <Sheet open={del} onClose={() => { setDel(false); setWord('') }} title="Eliminare l’account?">
        <p>Verranno cancellati per sempre il tuo account, i tuoi personaggi (anche nelle campagne degli altri), i tuoi tiri, le schede personali e i ritratti.</p>
        <p>Le campagne di cui sei master e che hanno altri giocatori non spariscono: passano al giocatore entrato per primo. Quelle senza giocatori vengono cancellate.</p>
        <p className="hint">Prima puoi scaricare i tuoi dati. Per confermare scrivi ELIMINA.</p>
        <input value={word} onChange={e => setWord(e.target.value)} placeholder="ELIMINA" autoCapitalize="characters" />
        <ErrorLine error={rm.error} />
        <div className="btn-row">
          <button className="btn btn-danger" disabled={word.trim().toUpperCase() !== 'ELIMINA' || rm.busy} onClick={() => rm.run(() => be.deleteMyAccount())}>Elimina per sempre</button>
          <button className="btn btn-ghost" onClick={() => { setDel(false); setWord('') }}>Annulla</button>
        </div>
      </Sheet>
    </section>
  )
}
