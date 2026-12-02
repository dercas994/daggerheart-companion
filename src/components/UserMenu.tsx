import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../App'
import { AccountSheet } from './Account'

/** Iconcina della persona in alto a destra: apre Account ed Esci. */
export function UserMenu() {
  const { be, user } = useApp()
  const [open, setOpen] = useState(false)
  const [account, setAccount] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => { const t = e.target as Node; if (!box.current?.contains(t) && !pop.current?.contains(t)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  const initial = (user.display_name || '').trim()[0]?.toUpperCase()
  return (
    <div className="user-menu" ref={box}>
      <button className="user-btn" aria-label={`Il tuo account, ${user.display_name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        {initial
          ? <span className="user-initial" aria-hidden="true">{initial}</span>
          : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4" /><path d="M4 20.5c1.4-4 4.4-6 8-6s6.6 2 8 6" /></svg>}
      </button>
      {open && createPortal(
        <div className="user-pop" role="menu" ref={pop}>
          <p className="user-name">{user.display_name}</p>
          <button role="menuitem" onClick={() => { setOpen(false); setAccount(true) }}>Account</button>
          <button role="menuitem" className="danger" onClick={() => be.signOut()}>Esci</button>
        </div>,
        document.body,
      )}
      <AccountSheet open={account} onClose={() => setAccount(false)} />
    </div>
  )
}
