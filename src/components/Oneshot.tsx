import { useApp } from '../App'
import { go } from '../lib/router'
import type { Character, Member } from '../lib/types'
import { ErrorLine, useAsync, useToast } from './ui'
import { Avatar } from './Portrait'

/**
 * Oneshot, vista del master: crea i personaggi già pronti e li assegna ai giocatori entrati.
 * I giocatori possono comunque crearsene uno o portare una scheda personale.
 */
export function OneshotCast({ campaignId, gmId, characters, members, look }: {
  campaignId: string; gmId: string; characters: Character[]; members: Member[]
  look: (c: Character) => { accent?: string; accent2?: string; portrait_url?: string }
}) {
  const { be } = useApp()
  const toast = useToast()
  const run = useAsync()
  const players = members.filter(m => m.role === 'player')
  const owned = new Set(characters.filter(c => c.owner_id !== gmId).map(c => c.owner_id))
  const waiting = players.filter(p => !owned.has(p.user_id))

  async function assign(c: Character, userId: string) {
    const r = await run.run(() => be.assignCharacter(c.id, userId || null))
    if (!r) return
    const who = players.find(p => p.user_id === userId)?.display_name
    toast({ text: who ? `${c.name} va a ${who}` : `${c.name} torna a te` })
  }

  return (
    <section className="panel oneshot-cast">
      <div className="section-head">
        <h2>Personaggi della oneshot</h2>
        <button className="btn btn-ghost small" onClick={() => go(`/c/${campaignId}/nuovo`)}>Crea un personaggio</button>
      </div>
      <p className="hint">Prepara i personaggi e, quando i giocatori entrano con il codice, scegli a chi va ognuno. Chi vuole può anche crearsene uno o portare una sua scheda personale.</p>
      {characters.length === 0 && <p className="empty">Nessun personaggio ancora.</p>}
      <ul className="oneshot-list">
        {characters.map(c => {
          const a = look(c)
          const mineGm = c.owner_id === gmId
          return (
            <li key={c.id}>
              <a href={`#/pg/${c.id}`} className="oneshot-who">
                <Avatar url={a.portrait_url} name={c.name} accent={a.accent} accent2={a.accent2} size={36} />
                <span>{c.name}</span>
              </a>
              <select aria-label={`A chi va ${c.name}`} value={mineGm ? '' : c.owner_id} disabled={run.busy} onChange={e => assign(c, e.target.value)}>
                <option value="">{mineGm ? 'Da assegnare' : 'Riprendilo tu'}</option>
                {players.map(p => (
                  <option key={p.user_id} value={p.user_id} disabled={owned.has(p.user_id) && p.user_id !== c.owner_id}>
                    {p.display_name}{owned.has(p.user_id) && p.user_id !== c.owner_id ? ' (ha già un personaggio)' : ''}
                  </option>
                ))}
              </select>
            </li>
          )
        })}
      </ul>
      {players.length === 0
        ? <p className="hint">Ancora nessun giocatore: condividi il codice da Gestisci.</p>
        : waiting.length > 0 && <p className="hint">Senza personaggio: {waiting.map(p => p.display_name).join(', ')}.</p>}
      <ErrorLine error={run.error} />
    </section>
  )
}
