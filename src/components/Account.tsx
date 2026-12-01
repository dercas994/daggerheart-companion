import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../App'
import type { AppInvite } from '../lib/types'
import { MyData } from './Privacy'
import { ErrorLine, Sheet, Spinner, useAsync, useToast } from './ui'
import { Emblem } from './Emblem'

/** Nuova password, scritta due volte. */
function NewPasswordForm({ onDone, cta }: { onDone: () => void; cta: string }) {
  const { be } = useApp()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const save = useAsync()
  const mismatch = pw2.length > 0 && pw !== pw2
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pw !== pw2) return
    const ok = await save.run(async () => { await be.changePassword(pw); return true })
    if (ok) onDone()
  }
  return (
    <form onSubmit={submit}>
      <label className="field"><span>Nuova password</span>
        <input type="password" required minLength={6} value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" autoFocus />
      </label>
      <label className="field"><span>Scrivila di nuovo</span>
        <input type="password" required minLength={6} value={pw2} onChange={e => setPw2(e.target.value)} autoComplete="new-password" />
      </label>
      {mismatch && <p className="hint">Le due password non coincidono.</p>}
      <ErrorLine error={save.error} />
      <button className="btn btn-primary wide" disabled={save.busy || pw.length < 6 || pw !== pw2}>{cta}</button>
    </form>
  )
}

/** Dopo l'accesso con una password temporanea: prima di tutto se ne sceglie una nuova. */
export function ForcePasswordChange() {
  const { user, setUser, be } = useApp()
  return (
    <main className="center-screen narrow">
      <Emblem size={56} />
      <h1>Scegli una nuova password</h1>
      <p className="hint">Ciao {user.display_name}, stai usando una password temporanea. Scegline una tua per continuare.</p>
      <div className="panel force-pw">
        <NewPasswordForm cta="Salva e continua" onDone={() => setUser({ ...user, must_change_password: false })} />
      </div>
      <button className="link-btn" onClick={() => be.signOut()}>Esci</button>
    </main>
  )
}

/** Account: nome al tavolo e cambio password. */
export function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useApp()
  const toast = useToast()
  const [changed, setChanged] = useState(false)
  useEffect(() => { if (open) setChanged(false) }, [open])
  return (
    <Sheet open={open} onClose={onClose} title="Il tuo account">
      <p className="hint">{user.email}</p>
      <NicknameForm />
      {user.admin && <AppInvites />}
      <MyData />
      <h3>Cambia password</h3>
      {changed ? <p className="notice">Password cambiata.</p> : <NewPasswordForm cta="Cambia password" onDone={() => { setChanged(true); toast({ text: 'Password cambiata' }) }} />}
    </Sheet>
  )
}

/** Il nome con cui gli altri ti vedono al tavolo. */
function NicknameForm() {
  const { be, user, setUser } = useApp()
  const toast = useToast()
  const [name, setName] = useState(user.display_name)
  const save = useAsync()
  const clean = name.trim()
  return (
    <form className="nick-form" onSubmit={async e => {
      e.preventDefault()
      const ok = await save.run(async () => { await be.updateDisplayName(clean); return true })
      if (ok) { setUser({ ...user, display_name: clean }); toast({ text: 'Nome aggiornato' }) }
    }}>
      <label className="field"><span>Nome visibile al tavolo</span>
        <span className="nick-row">
          <input value={name} maxLength={40} onChange={e => setName(e.target.value)} autoComplete="nickname" />
          <button className="btn btn-ghost" disabled={save.busy || !clean || clean === user.display_name}>Salva</button>
        </span>
      </label>
      <ErrorLine error={save.error} />
    </form>
  )
}

/** Solo per l'amministratore: codici per registrarsi all'app (uno per persona). */
function AppInvites() {
  const { be } = useApp()
  const toast = useToast()
  const [list, setList] = useState<AppInvite[] | null>(null)
  const [note, setNote] = useState('')
  const [showUsed, setShowUsed] = useState(false)
  const run = useAsync()
  useEffect(() => { be.listAppInvites().then(setList).catch(() => setList([])) }, [be])
  const free = (list ?? []).filter(i => !i.used_at)
  const used = (list ?? []).filter(i => i.used_at)
  const link = (code: string) => `${location.origin}${location.pathname}?invito=${code}`
  async function share(code: string) {
    const text = `Ti invito su GdR Companion! Registrati con il codice ${code}: ${link(code)}`
    try { if (navigator.share) { await navigator.share({ title: 'GdR Companion', text }); return } } catch { return }
    await navigator.clipboard?.writeText(text)
    toast({ text: 'Invito copiato' })
  }
  return (
    <section className="app-invites">
      <h3>Inviti all’app</h3>
      <p className="hint">Ci si registra solo con un codice. Ogni codice vale per una persona e si consuma alla registrazione.</p>
      <div className="inv-new">
        <input value={note} maxLength={80} onChange={e => setNote(e.target.value)} placeholder="Per chi è? (facoltativo)" />
        <button className="btn btn-primary" disabled={run.busy} onClick={async () => {
          const i = await run.run(() => be.createAppInvite(note.trim()))
          if (i) { setList(l => [i, ...(l ?? [])]); setNote('') }
        }}>Genera codice</button>
      </div>
      <ErrorLine error={run.error} />
      {!list && <Spinner />}
      {list && free.length === 0 && <p className="empty">Nessun codice libero.</p>}
      <ul className="inv-list">
        {free.map(i => (
          <li key={i.code}>
            <span><code>{i.code}</code>{i.note && <small>{i.note}</small>}</span>
            <span className="inv-act">
              <button className="btn btn-ghost small" onClick={() => share(i.code)}>Condividi</button>
              <button className="btn btn-ghost small danger-text" onClick={async () => { await be.deleteAppInvite(i.code).catch(() => {}); setList(l => (l ?? []).filter(x => x.code !== i.code)) }}>Elimina</button>
            </span>
          </li>
        ))}
      </ul>
      {used.length > 0 && <button className="link-btn" onClick={() => setShowUsed(v => !v)}>{showUsed ? 'Nascondi' : 'Mostra'} i codici usati ({used.length})</button>}
      {showUsed && (
        <ul className="inv-list used">
          {used.map(i => <li key={i.code}><span><code>{i.code}</code><small>{i.used_email}{i.note ? `, ${i.note}` : ''}, {new Date(i.used_at!).toLocaleDateString('it-IT')}</small></span></li>)}
        </ul>
      )}
    </section>
  )
}
