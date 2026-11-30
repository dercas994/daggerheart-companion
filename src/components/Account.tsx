import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../App'
import type { AdminUser } from '../lib/types'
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

/** Account: cambio password e, per l'amministratore, il ripristino delle password dei giocatori. */
export function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useApp()
  const toast = useToast()
  const [changed, setChanged] = useState(false)
  useEffect(() => { if (open) setChanged(false) }, [open])
  return (
    <Sheet open={open} onClose={onClose} title="Il tuo account">
      <p className="hint">{user.email}</p>
      <NicknameForm />
      <h3>Cambia password</h3>
      {changed ? <p className="notice">Password cambiata.</p> : <NewPasswordForm cta="Cambia password" onDone={() => { setChanged(true); toast({ text: 'Password cambiata' }) }} />}
      {user.admin && <AdminUsers />}
    </Sheet>
  )
}

function AdminUsers() {
  const { be, user } = useApp()
  const [list, setList] = useState<AdminUser[] | null>(null)
  const [temp, setTemp] = useState<{ id: string; pw: string } | null>(null)
  const [q, setQ] = useState('')
  const reset = useAsync()
  useEffect(() => { be.adminListUsers().then(setList).catch(() => setList([])) }, [be])
  const norm = (s: string) => s.toLowerCase()
  const shown = (list ?? []).filter(u => u.id !== user.id).filter(u => !q || norm(u.display_name + ' ' + u.email).includes(norm(q)))
  return (
    <section className="admin-users">
      <h3>Password dei giocatori</h3>
      <p className="hint">Se qualcuno ha dimenticato la password, generane una temporanea e passagliela. Al primo accesso dovrà sceglierne una nuova.</p>
      {list && list.length > 6 && <input className="best-search" type="search" placeholder="Cerca per nome o email" value={q} onChange={e => setQ(e.target.value)} />}
      {!list && <Spinner />}
      <ErrorLine error={reset.error} />
      <ul className="admin-list">
        {shown.map(u => (
          <li key={u.id}>
            <span className="au-who"><b>{u.display_name || 'Senza nome'}</b><small>{u.email}</small></span>
            {temp?.id === u.id ? (
              <span className="au-temp">
                <code>{temp.pw}</code>
                <button className="btn btn-ghost small" onClick={() => navigator.clipboard?.writeText(temp.pw)}>Copia</button>
              </span>
            ) : (
              <button className="btn btn-ghost small" disabled={reset.busy} onClick={async () => {
                if (!confirm(`Generare una password temporanea per ${u.display_name || u.email}? Quella attuale smetterà di funzionare.`)) return
                const pw = await reset.run(() => be.adminResetPassword(u.id))
                if (pw) setTemp({ id: u.id, pw })
              }}>Password temporanea</button>
            )}
          </li>
        ))}
      </ul>
    </section>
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
