import { useState, type ReactNode } from 'react'
import { useApp } from '../App'
import { Emblem } from './Emblem'
import { RulesBook, SpellbookIcon } from './RulesBook'
import { WsEmblem } from './ws/WsEmblem'

/**
 * Barra in alto. `rules` mostra il libro delle regole (dentro Daggerheart);
 * `logout` mostra il tasto Esci (di base solo nelle pagine senza «indietro»).
 */
export function TopBar({ title, back, right, rules = true, logout, game }: { title: ReactNode; back?: string; right?: ReactNode; rules?: boolean; logout?: boolean; game?: 'daggerheart' | 'wildsea' }) {
  const { be } = useApp()
  const [book, setBook] = useState(false)
  return (
    <>
    <header className="topbar">
      {back ? <a className="icon-btn" href={back} aria-label="Indietro">‹</a> : <a href="#/" aria-label="Scegli il gioco">{game === 'wildsea' ? <WsEmblem size={32} /> : <Emblem size={30} />}</a>}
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
