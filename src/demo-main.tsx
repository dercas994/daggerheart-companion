// Pagina demo ad accesso libero (demo.html): stessa app, ma senza account e con i
// dati salvati solo nel browser di chi la prova. La pagina principale non la usa.
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Authed } from './App'
import { Spinner, ToastHost } from './components/ui'
import { demoBackend, resetDemo, wipeDemo } from './lib/backend/demo'
import './styles/app.css'
import './styles/wildsea.css'
import './styles/totem.css'
import './styles/kob.css'
import './styles/eightbit.css'
import { initEightBit } from './lib/eightbit'
initEightBit()

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const EPOCH = 'gcdemo:epoch'

/** Chiede al server se la demo è aperta. Se è chiusa o è stata azzerata, cancella i dati locali. */
async function demoStatus(): Promise<{ open: boolean; epoch: number }> {
  if (!URL_ || !KEY) return { open: true, epoch: 0 }
  const r = await fetch(`${URL_}/rest/v1/rpc/demo_status`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: '{}' })
  if (!r.ok) throw new Error(String(r.status))
  return r.json()
}

function DemoGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<'wait' | 'open' | 'closed'>('wait')
  useEffect(() => {
    let alive = true, started = false
    const check = () => demoStatus().then(s => {
      if (!alive) return
      if (!s.open) { wipeDemo(); setState('closed'); return }
      const prev = localStorage.getItem(EPOCH)
      if (prev !== String(s.epoch)) {
        const hadData = prev !== null
        wipeDemo(); localStorage.setItem(EPOCH, String(s.epoch))
        if (hadData && started) { location.hash = '#/'; location.reload(); return }
      }
      started = true; setState('open')
    }).catch(() => { if (alive) { wipeDemo(); setState('closed') } })
    check()
    // ricontrollo ogni tanto e quando si torna sulla scheda: se la chiudi, si chiude anche per chi è dentro
    const t = setInterval(check, 60000)
    const vis = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', vis)
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', vis) }
  }, [])
  if (state === 'wait') return <div className="center-screen"><Spinner /></div>
  if (state === 'closed') return (
    <main className="center-screen narrow demo-closed">
      <h1 className="brand">GdR Companion</h1>
      <p>La demo al momento è chiusa.</p>
    </main>
  )
  return <>{children}<DemoPill /></>
}

function DemoPill() {
  // chiuso è solo un'etichetta piccola, per non coprire i pulsanti dell'app
  const [step, setStep] = useState<0 | 1 | 2>(0)
  return (
    <div className={'demo-pill' + (step ? ' open' : '')} role="note">
      {step === 0 && <button className="demo-tag" onClick={() => setStep(1)} title="Quello che fai resta solo in questo browser">Demo</button>}
      {step === 1 && <>
        <span>Demo: i dati restano in questo browser.</span>
        <button onClick={() => setStep(2)}>Ricomincia</button>
        <button onClick={() => setStep(0)} aria-label="Chiudi">✕</button>
      </>}
      {step === 2 && <>
        <span>Ricominciare da capo?</span>
        <button onClick={() => resetDemo()}>Sì</button>
        <button onClick={() => setStep(0)}>No</button>
      </>}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><ToastHost><DemoGate><Authed be={demoBackend} /></DemoGate></ToastHost></StrictMode>
)
