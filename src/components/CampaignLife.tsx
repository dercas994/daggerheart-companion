import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { go } from '../lib/router'
import type { Character } from '../lib/types'
import { Avatar } from './Portrait'
import { ErrorLine, Sheet, Spinner, useAsync, useToast } from './ui'

/** Il giocatore lascia la campagna: il PG torna tra le schede personali, al master resta come PNG. */
export function LeaveCampaign({ campaignId, name, home, word = 'campagna', personal = true }: { campaignId: string; name: string; home: string; word?: string; personal?: boolean }) {
  const { be } = useApp()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const run = useAsync()
  return (
    <>
      <button className="btn-link danger leave-link" onClick={() => setOpen(true)}>Lascia la {word}</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Lasciare ${name}?`}>
        <p>Non la vedrai più tra le tue {word === 'serata' ? 'serate' : 'campagne'}.{' '}
          {personal ? 'Il tuo personaggio torna tra le tue schede personali, così com’è adesso; al master ne resta una copia come PNG.' : 'Il tuo personaggio resta al master come PNG.'}</p>
        <p className="hint">Per rientrare ti servirà di nuovo il codice invito.</p>
        <ErrorLine error={run.error} />
        <div className="btn-row">
          <button className="btn btn-danger" disabled={run.busy} onClick={async () => { const n = await run.run(() => be.leaveCampaign(campaignId)); if (n === undefined) return
            if (n > 0) toast({ text: n === 1 ? 'Il personaggio è tra le tue schede personali' : `${n} personaggi sono tra le tue schede personali` })
            go(home) }}>Lascia la {word}</button>
          <button className="btn btn-ghost" onClick={() => setOpen(false)}>Resto</button>
        </div>
      </Sheet>
    </>
  )
}

/** Avviso in cima a una campagna archiviata. */
export function ArchivedBanner({ at, isGm, onRestore }: { at?: string | null; isGm: boolean; onRestore: () => void }) {
  if (!at) return null
  return (
    <p className="panel archived-banner">
      <span>Archiviata il {new Date(at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}. Si può ancora consultare.</span>
      {isGm && <button className="btn btn-ghost small" onClick={onRestore}>Riattiva</button>}
    </p>
  )
}

/** Porta in campagna una delle schede personali (un solo PG per campagna). */
export function BringCharacter({ campaignId, game, accent }: { campaignId: string; game: 'daggerheart' | 'wildsea'; accent: (c: Character) => { accent?: string; accent2?: string; portrait_url?: string } }) {
  const { be, user } = useApp()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<Character[] | null>(null)
  const run = useAsync()
  useEffect(() => {
    if (!open) return
    setList(null)
    be.soloCampaign(game).then(s => be.listCharacters(s.id)).then(cs => setList(cs.filter(c => c.owner_id === user.id))).catch(() => setList([]))
  }, [open, be, game, user.id])
  return (
    <>
      <button className="btn btn-ghost" onClick={() => setOpen(true)}>Usa una scheda personale</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Porta una scheda personale">
        <p className="hint">La scheda si sposta in questa campagna e non sarà più tra le tue schede personali. Puoi avere un solo personaggio per campagna.</p>
        {!list && <Spinner />}
        {list && list.length === 0 && <p className="empty">Non hai schede personali di questo gioco.</p>}
        <ErrorLine error={run.error} />
        <div className="mine-list">
          {list?.map(c => {
            const a = accent(c)
            return (
              <button key={c.id} className="mine-item" disabled={run.busy} onClick={async () => {
                const moved = await run.run(() => be.moveCharacter(c.id, campaignId))
                if (moved) { toast({ text: `${c.name} è entrato in campagna` }); go(`/pg/${c.id}`) }
              }}>
                <Avatar url={a.portrait_url} name={c.name} accent={a.accent} accent2={a.accent2} size={40} />
                <span className="mine-name">{c.name}</span>
                <span className="mine-go">Porta qui</span>
              </button>
            )
          })}
        </div>
      </Sheet>
    </>
  )
}
