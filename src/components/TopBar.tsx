import { useState, type ReactNode } from 'react'
import { useApp } from '../App'
import { DhEmblem, Emblem } from './Emblem'
import { RulesBook, SpellbookIcon } from './RulesBook'
import { WsEmblem } from './ws/WsEmblem'
import { TtEmblem } from './totem/TtEmblem'

/**
 * Barra in alto. `rules` mostra il libro delle regole (dentro Daggerheart);
 * `logout` mostra il tasto Esci (di base solo nelle pagine senza «indietro»).
 */
export function TopBar({ title, back, right, rules = true, logout, game, brand }: { title: ReactNode; back?: string; right?: ReactNode; rules?: boolean; logout?: boolean; game?: 'daggerheart' | 'wildsea' | 'totem'; brand?: boolean }) {
  const { be } = useApp()
  const [book, setBook] = useState(false)
  return (
    <>
    <header className="topbar">
      {back ? <a className="icon-btn" href={back} aria-label="Indietro">‹</a> : <a href="#/" aria-label="Scegli il gioco">{brand ? <Emblem size={34} /> : game === 'wildsea' ? <WsEmblem size={32} /> : game === 'totem' ? <TtEmblem size={32} /> : <DhEmblem size={30} />}</a>}
      <h1 className="topbar-title">{title}</h1>
      <div className="topbar-right">
        {right}
        {rules && <button className="icon-btn rules-btn" onClick={() => setBook(true)} aria-label="Bigino delle regole" title="Bigino delle regole"><SpellbookIcon /></button>}
        {(logout ?? !back) && <button className="btn btn-ghost small" onClick={() => be.signOut()}>Esci</button>}
      </div>
    </header>
    {rules && <RulesBook open={book} onClose={() => setBook(false)} game={game} />}
    </>
  )
}
