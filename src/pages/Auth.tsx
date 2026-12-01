import { useState, type FormEvent } from 'react'
import type { Backend } from '../lib/types'
import { ErrorLine, Sheet, useAsync } from '../components/ui'
import { PrivacyText } from '../components/Privacy'
import { Emblem } from '../components/Emblem'
import { AppDownload } from '../components/AppDownload'
import { useGameTheme } from '../lib/game'

export function AuthPage({ be }: { be: Backend }) {
  const [mode, setMode] = useState<'in' | 'up'>(() => (new URLSearchParams(location.search).get('invito') ? 'up' : 'in'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [invite, setInvite] = useState(() => new URLSearchParams(location.search).get('invito') ?? '')
  const [notice, setNotice] = useState<string | null>(null)
  const [privacy, setPrivacy] = useState(false)
  const [policy, setPolicy] = useState(false)
  const [forgot, setForgot] = useState(false)
  const { busy, error, run } = useAsync()
  useGameTheme(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setNotice(null)
    if (mode === 'in') await run(() => be.signIn(email.trim(), password))
    else {
      const r = await run(() => be.signUp(email.trim(), password, name.trim() || email.split('@')[0], invite))
      if (r?.needsConfirm) { setNotice('Account creato. Apri l’email di conferma, poi accedi qui.'); setMode('in') }
    }
  }

  return (
    <main className="auth">
      <div className="auth-hero">
        <Emblem size={120} />
        <h1 className="brand">GdR<br /><span>Companion</span></h1>
        <p className="auth-tag">Schede, dadi e il gruppo sott’occhio, per ogni gioco del vostro tavolo.</p>
        <AppDownload />
      </div>
      <form className="panel auth-form" onSubmit={submit}>
        <div className="seg">
          <button type="button" className={mode === 'in' ? 'sel' : ''} onClick={() => setMode('in')}>Accedi</button>
          <button type="button" className={mode === 'up' ? 'sel' : ''} onClick={() => setMode('up')}>Registrati</button>
        </div>
        {mode === 'up' && (
          <label className="field"><span>Codice invito</span>
            <input required value={invite} onChange={e => setInvite(e.target.value.toUpperCase())} placeholder="ABCD-1234" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={12} />
            <small className="hint">GdR Companion è su invito: il codice te lo dà chi gestisce l’app.</small>
          </label>
        )}
        {mode === 'up' && (
          <label className="field"><span>Nome visibile al tavolo</span>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Roberto" autoComplete="nickname" />
          </label>
        )}
        <label className="field"><span>Email</span>
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label className="field"><span>Password</span>
          <input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
        </label>
        {mode === 'up' && (
          <label className="check privacy-check">
            <input type="checkbox" required checked={privacy} onChange={e => setPrivacy(e.target.checked)} />
            <span>Ho letto l’<button type="button" className="link-btn inline" onClick={e => { e.preventDefault(); setPolicy(true) }}>informativa privacy</button> e ho almeno 14 anni.</span>
          </label>
        )}
        <ErrorLine error={error} />
        {notice && <p className="notice">{notice}</p>}
        <button className="btn btn-primary" disabled={busy}>{mode === 'in' ? 'Accedi' : 'Crea account'}</button>
        {mode === 'in' && <button type="button" className="link-btn forgot" onClick={() => setForgot(f => !f)}>Password dimenticata?</button>}
        {mode === 'in' && forgot && <ForgotPassword be={be} email={email} />}
      </form>
      <p className="auth-foot"><a href="#/privacy">Informativa privacy</a></p>
      <Sheet open={policy} onClose={() => setPolicy(false)} title="Informativa privacy" wide><PrivacyText /></Sheet>
    </main>
  )
}

/** Password dimenticata: link via email se il server di posta è attivo, altrimenti la strada del master. */
function ForgotPassword({ be, email }: { be: Backend; email: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'manual'>('idle')
  const [err, setErr] = useState<string | null>(null)
  const ok = /.+@.+\..+/.test(email.trim())
  async function send() {
    setState('busy'); setErr(null)
    try { await be.requestPasswordReset(email.trim()); setState('sent') }
    catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      if (m === 'NO_EMAIL') setState('manual'); else { setErr(m); setState('idle') }
    }
  }
  if (state === 'sent') return <p className="notice">Se esiste un account con questa email, ti è arrivato un link per scegliere una nuova password. Controlla anche lo spam.</p>
  if (state === 'manual') return <p className="notice">Al momento l’app non riesce a mandare email. Scrivi a chi gestisce l’app: ti aiuterà a rientrare.</p>
  return (
    <div className="forgot-box">
      <p className="hint">{ok ? `Ti mandiamo un link a ${email.trim()} per scegliere una nuova password.` : 'Scrivi la tua email qui sopra, poi chiedi il link.'}</p>
      <button type="button" className="btn btn-ghost wide" disabled={!ok || state === 'busy'} onClick={send}>{state === 'busy' ? 'Invio…' : 'Mandami il link'}</button>
      <ErrorLine error={err} />
    </div>
  )
}
