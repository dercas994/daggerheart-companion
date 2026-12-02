import { tapTitle } from '../lib/eightbit'
import { useState, type ReactNode } from 'react'
import { KbEmblem } from './kob/KbEmblem'
import { DhEmblem, Emblem } from './Emblem'
import { RulesBook, SpellbookIcon } from './RulesBook'
import { WsEmblem } from './ws/WsEmblem'
import { TtEmblem } from './totem/TtEmblem'
import { UserMenu } from './UserMenu'
import { Bell } from './Bell'

/**
 * Barra in alto. `rules` mostra il libro delle regole (dentro Daggerheart);
 * In alto a destra c'è sempre l'iconcina della persona con Account ed Esci.
 */
export function TopBar({ title, back, right, rules = true, game, brand }: { title: ReactNode; back?: string; right?: ReactNode; rules?: boolean; logout?: boolean; game?: 'daggerheart' | 'wildsea' | 'totem' | 'kob'; brand?: boolean }) {
  const [book, setBook] = useState(false)
  return (
    <>
    <header className="topbar">
      {back ? <a className="icon-btn" href={back} aria-label="Indietro">‹</a> : <a href="#/" aria-label="Scegli il gioco">{brand ? <Emblem size={34} /> : game === 'wildsea' ? <WsEmblem size={32} /> : game === 'totem' ? <TtEmblem size={32} /> : game === 'kob' ? <KbEmblem size={32} /> : <DhEmblem size={30} />}</a>}
      <h1 className="topbar-title" onClick={e => tapTitle(e.currentTarget)}>{title}</h1>
      <div className="topbar-right">
        {right}
        {rules && <button className="icon-btn rules-btn" onClick={() => setBook(true)} aria-label="Bigino delle regole" title="Bigino delle regole"><SpellbookIcon /></button>}
        <Bell />
        <UserMenu />
      </div>
    </header>
    {rules && <RulesBook open={book} onClose={() => setBook(false)} game={game} />}
    </>
  )
}
