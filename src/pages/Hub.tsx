import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { TopBar } from '../components/TopBar'
import { AppDownload } from '../components/AppDownload'
import { AccountSheet } from '../components/Account'
import { go } from '../lib/router'
import type { CampaignWithRole } from '../lib/types'
import { WsEmblem } from '../components/ws/WsEmblem'
import { TtEmblem } from '../components/totem/TtEmblem'
import { rememberGame } from '../lib/game'

/** Primo schermo: si sceglie il gioco. */
export function HubPage() {
  const { be, user } = useApp()
  const [list, setList] = useState<CampaignWithRole[] | null>(null)
  const [entering, setEntering] = useState<null | 'dh' | 'ws' | 'tt'>(null)
  const [account, setAccount] = useState(false)
  useEffect(() => { be.listMyCampaigns().then(l => { l.forEach(c => rememberGame(c.id, c.game)); setList(l) }).catch(() => setList([])) }, [be])

  const meta = (game: string) => {
    if (!list) return ''
    const n = list.filter(c => !c.solo && (c.game ?? 'daggerheart') === game).length
    return n === 0 ? 'Nessuna campagna ancora' : `${n} ${n === 1 ? 'campagna' : 'campagne'}`
  }

  function enter(to: 'dh' | 'ws' | 'tt') {
    if (entering) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { go('/' + to); return }
    setEntering(to)
    setTimeout(() => go('/' + to), to === 'dh' ? 700 : 850)
  }

  return (
    <>
      <TopBar title="GdR Companion" rules={false} brand />
      <main className={`page hub ${entering ? 'entering' : ''}`}>
        <section className="hub-hello">
          <img className="hub-logo" src="./logo.svg" alt="" aria-hidden="true" />
          <h1>Ciao, {user.display_name}</h1>
          <p>A cosa giochiamo?</p>
        </section>

        <ul className="hub-games">
          <li>
            <button className="game-card dh" onClick={() => enter('dh')} aria-label="Entra in Daggerheart">
              <img className="game-vortex" src="./vortex.svg" alt="" aria-hidden="true" />
              <span className="game-text">
                <span className="game-name">Daggerheart</span>
                <span className="game-tag">Speranza e Paura, i Dadi della Dualità</span>
                {meta('daggerheart') && <span className="game-meta">{meta('daggerheart')}</span>}
              </span>
              <span className="game-go">Entra</span>
            </button>
          </li>
          <li>
            <button className="game-card ws" onClick={() => enter('ws')} aria-label="Entra in The Wildsea">
              <WsEmblem size={96} className="game-ws-mark" />
              <span className="game-text">
                <span className="game-name">The Wildsea</span>
                <span className="game-tag">Navi, chiome infinite e una riserva di d6</span>
                {meta('wildsea') && <span className="game-meta">{meta('wildsea')}</span>}
              </span>
              <span className="game-go">Salpa</span>
            </button>
          </li>
          <li>
            <button className="game-card tt" onClick={() => enter('tt')} aria-label="Entra in Totem">
              <TtEmblem size={96} className="game-tt-mark" />
              <span className="game-text">
                <span className="game-name">Totem</span>
                <span className="game-tag">Case infestate, una moneta e tre Nodi da sciogliere</span>
                {(() => { const n = list?.filter(c => !c.solo && c.game === 'totem').length ?? 0; return list && <span className="game-meta">{n === 0 ? 'Nessuna serata ancora' : `${n} ${n === 1 ? 'serata' : 'serate'}`}</span> })()}
              </span>
              <span className="game-go">Entra</span>
            </button>
          </li>
          <li>
            <div className="game-card soon" aria-disabled="true">
              <span className="game-soon-mark" aria-hidden="true">+</span>
              <span className="game-text">
                <span className="game-name">Altri giochi</span>
                <span className="game-tag">Se c’è un gioco che vorreste al tavolo, ditelo al master.</span>
              </span>
            </div>
          </li>
        </ul>

        <footer className="home-foot">
          <AppDownload compact />
          <button className="btn btn-ghost" onClick={() => setAccount(true)}>Il tuo account</button>
        </footer>
      </main>
      {entering === 'dh' && <div className="hub-portal" aria-hidden="true"><img src="./vortex.svg" alt="" /></div>}
      {entering === 'ws' && <div className="hub-portal ws-portal" aria-hidden="true"><div className="portal-mark"><WsEmblem size={260} still /></div></div>}
      {entering === 'tt' && <div className="hub-portal tt-portal" aria-hidden="true"><div className="portal-mark"><TtEmblem size={260} className="still" /></div></div>}
      <AccountSheet open={account} onClose={() => setAccount(false)} />
    </>
  )
}
