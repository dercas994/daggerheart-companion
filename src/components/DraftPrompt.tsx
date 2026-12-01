import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { go, useRoute } from '../lib/router'
import type { Draft } from '../lib/types'
import { Sheet, useAsync, useToast } from './ui'

const GAME_NAME: Record<string, string> = { daggerheart: 'Daggerheart', wildsea: 'The Wildsea', totem: 'Totem' }
const SEEN = 'gc.draftPrompt'

/** All'apertura dell'app: se c'è una creazione del personaggio lasciata a metà, propone di riprenderla. */
export function DraftPrompt() {
  const { be, user } = useApp()
  const route = useRoute()
  const toast = useToast()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [confirm, setConfirm] = useState(false)
  const del = useAsync()

  useEffect(() => {
    // una volta per apertura dell'app (e per account)
    try { if (sessionStorage.getItem(SEEN) === user.id) return; sessionStorage.setItem(SEEN, user.id) } catch { /* niente */ }
    be.listDrafts().then(setDrafts).catch(() => {})
  }, [be, user.id])

  const d = drafts[0]
  // se si è già dentro quella creazione non serve chiedere
  const inside = d && route.name === 'wizard' && route.campaignId === d.campaign_id
  if (!d || inside) return null
  const next = () => { setConfirm(false); setDrafts(x => x.slice(1)) }
  const game = GAME_NAME[d.game] ?? 'gioco'
  const exp = new Date(d.expires_at)
  const until = ([8, 11].includes(exp.getDate()) ? 'l’' : 'il ') + exp.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })
  const who = d.name ? `«${d.name}»` : 'il tuo personaggio'
  const where = d.solo ? 'tra le schede personali' : d.campaign_name ? `in «${d.campaign_name}»` : ''

  return (
    <Sheet open onClose={next} title={confirm ? 'Cancellare la bozza?' : 'Creazione in sospeso'}>
      {!confirm ? (
        <>
          <p>Vuoi riprendere la creazione del tuo personaggio di <b>{game}</b>?</p>
          <p className="hint">Stavi creando {who} {where}. Se non la riprendi, la bozza si cancella da sola {until}.</p>
          <div className="btn-row">
            <button className="btn btn-primary" onClick={() => { const id = d.campaign_id; next(); go(`/c/${id}/nuovo`) }}>Riprendi</button>
            <button className="btn btn-ghost" onClick={() => setConfirm(true)}>No</button>
          </div>
        </>
      ) : (
        <>
          <p>Il personaggio {d.name ? `«${d.name}» ` : ''}verrà cancellato e non potrai più recuperare le scelte fatte.</p>
          <div className="btn-row">
            <button className="btn btn-danger" disabled={del.busy} onClick={async () => {
              const ok = await del.run(() => be.deleteDraft(d.campaign_id).then(() => true))
              if (ok) { toast({ text: 'Bozza cancellata' }); next() }
            }}>Cancella il personaggio</button>
            <button className="btn btn-ghost" onClick={() => setConfirm(false)}>Annulla</button>
          </div>
        </>
      )}
    </Sheet>
  )
}
