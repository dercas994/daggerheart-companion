import { useState } from 'react'
import { useApp } from '../App'
import { go } from '../lib/router'
import { ErrorLine, Sheet, useAsync } from './ui'

/** Il giocatore lascia la campagna. I suoi personaggi restano al master. */
export function LeaveCampaign({ campaignId, name, home, word = 'campagna' }: { campaignId: string; name: string; home: string; word?: string }) {
  const { be } = useApp()
  const [open, setOpen] = useState(false)
  const run = useAsync()
  return (
    <>
      <button className="btn-link danger leave-link" onClick={() => setOpen(true)}>Lascia la {word}</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Lasciare ${name}?`}>
        <p>Non la vedrai più tra le tue {word === 'serata' ? 'serate' : 'campagne'}. I tuoi personaggi restano al master, che potrà tenerli o eliminarli.</p>
        <p className="hint">Per rientrare ti servirà di nuovo il codice invito.</p>
        <ErrorLine error={run.error} />
        <div className="btn-row">
          <button className="btn btn-danger" disabled={run.busy} onClick={async () => { const ok = await run.run(() => be.leaveCampaign(campaignId).then(() => true)); if (ok) go(home) }}>Lascia la {word}</button>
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
