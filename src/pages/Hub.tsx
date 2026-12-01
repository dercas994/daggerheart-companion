import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { TopBar } from '../components/TopBar'
import { AppDownload } from '../components/AppDownload'
import { AccountSheet } from '../components/Account'
import { go } from '../lib/router'
import type { CampaignWithRole } from '../lib/types'

/** Primo schermo: si sceglie il gioco. Per ora c'è solo Daggerheart. */
export function HubPage() {
  const { be, user } = useApp()
  const [list, setList] = useState<CampaignWithRole[] | null>(null)
  const [entering, setEntering] = useState(false)
  const [account, setAccount] = useState(false)
  useEffect(() => { be.listMyCampaigns().then(setList).catch(() => setList([])) }, [be])

  const camps = list?.filter(c => !c.solo).length ?? 0
  const meta = list ? (camps === 0 ? 'Nessuna campagna ancora' : `${camps} ${camps === 1 ? 'campagna' : 'campagne'}`) : ''

  function enter() {
    if (entering) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { go('/dh'); return }
    setEntering(true)
    setTimeout(() => go('/dh'), 700)
  }

  return (
    <>
      <TopBar title="GdR Companion" rules={false} />
      <main className={`page hub ${entering ? 'entering' : ''}`}>
        <section className="hub-hello">
          <h1>Ciao, {user.display_name}</h1>
          <p>A cosa giochiamo?</p>
        </section>

        <ul className="hub-games">
          <li>
            <button className="game-card dh" onClick={enter} aria-label="Entra in Daggerheart">
              <img className="game-vortex" src="./vortex.svg" alt="" aria-hidden="true" />
              <span className="game-text">
                <span className="game-name">Daggerheart</span>
                <span className="game-tag">Speranza e Paura, i Dadi della Dualità</span>
                {meta && <span className="game-meta">{meta}</span>}
              </span>
              <span className="game-go">Entra</span>
            </button>
          </li>
          <li>
            <div className="game-card soon" aria-disabled="true">
              <span className="game-soon-mark" aria-hidden="true">+</span>
              <span className="game-text">
                <span className="game-name">Altri giochi</span>
                <span className="game-tag">In arrivo. Se c’è un gioco che vorreste al tavolo, ditelo al master.</span>
              </span>
            </div>
          </li>
        </ul>

        <footer className="home-foot">
          <AppDownload compact />
          <button className="btn btn-ghost" onClick={() => setAccount(true)}>Il tuo account</button>
        </footer>
      </main>
      {entering && <div className="hub-portal" aria-hidden="true"><img src="./vortex.svg" alt="" /></div>}
      <AccountSheet open={account} onClose={() => setAccount(false)} />
    </>
  )
}
