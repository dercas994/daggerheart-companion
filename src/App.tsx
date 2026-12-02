import { initPush } from './lib/push'
import { IS_DEMO } from './lib/demoFlag'
import React, { createContext, useContext, useEffect, useState } from 'react'
import { KbCampaignPage, KbCharacterPage, KbWizardPage } from './pages/Kob'
import { Tour } from './components/Tour'
import type { Backend, User } from './lib/types'
import { backend } from './lib/backend'
import { useRoute } from './lib/router'
import { Spinner, ToastHost } from './components/ui'
import { AuthPage } from './pages/Auth'
import { ScreenPage } from './pages/Screen'
import { HubPage } from './pages/Hub'
import { ForcePasswordChange } from './components/Account'
import { HomePage } from './pages/Home'
import { CampaignPage } from './pages/Campaign'
import { WizardPage } from './pages/Wizard'
import { DraftPrompt } from './components/DraftPrompt'
import { PrivacyNotice, PrivacyPage } from './components/Privacy'
import { CharacterPage } from './pages/Character'
import { SiteFreshness, UpdateBanner } from './components/UpdateBanner'
import { useGameOf, useGameTheme } from './lib/game'
import { WsCampaignPage } from './pages/WsCampaign'
import { WsCharacterPage } from './pages/WsCharacter'
import { WsWizardPage } from './pages/WsWizard'
import { TtCampaignPage, TtCharacterPage, TtWizardPage } from './pages/Totem'

interface Ctx { be: Backend; user: User; setUser: (u: User | null) => void }
const AppCtx = createContext<Ctx | null>(null)
export const useApp = () => useContext(AppCtx)!

export default function App() {
  if (!backend) return <NotConfigured />
  return <ToastHost><UpdateBanner /><SiteFreshness /><Authed be={backend} /></ToastHost>
}

export function Authed({ be }: { be: Backend }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const route = useRoute()

  useEffect(() => {
    be.getUser().then(setUser).catch(() => setUser(null))
    return be.onAuthChange(u => setUser(u))
  }, [be])
  // notifiche sul dispositivo: rinnovo la registrazione e gestisco il tocco sulle notifiche
  const uid = user?.id
  useEffect(() => { if (uid && !IS_DEMO) initPush(be) }, [be, uid])
  // ritorno da Google Calendar (…#/?google=ok): avviso e pulisco l'indirizzo
  const [googleMsg, setGoogleMsg] = useState<string | null>(null)
  useEffect(() => {
    const m = location.hash.match(/[?&]google=(\w+)/)
    if (!m) return
    setGoogleMsg({ ok: 'Google Calendar collegato: le sessioni confermate compaiono nel calendario “GdR Companion”. Se eri nell’app, puoi tornarci.', annullato: 'Collegamento a Google annullato.', scaduto: 'Il collegamento a Google è scaduto: riprova dal tuo Account.' }[m[1]] ?? 'Non sono riuscito a collegare Google Calendar: riprova dal tuo Account.')
    history.replaceState(null, '', location.pathname + '#/')
    // appena collegato: riallineo subito il calendario, nel caso il primo giro non sia riuscito
    if (m[1] === 'ok') setTimeout(() => be.googleSync().catch(() => {}), 1500)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (route.name === 'privacy') return <Themed game={null}><PrivacyPage /></Themed>
  // lo schermo esterno non chiede l'accesso: basta il codice
  if (route.name === 'screen') return <ScreenPage be={be} code={route.code} />
  if (user === undefined) return <div className="center-screen"><Spinner /></div>
  if (!user) return <AuthPage be={be} />

  return (
    <AppCtx.Provider value={{ be, user, setUser }}>
      {user.must_change_password ? <ForcePasswordChange /> : <>
      <DraftPrompt />
      <PrivacyNotice />
      {googleMsg && <div className="google-msg" role="status"><span>{googleMsg}</span><button className="btn btn-ghost small" onClick={() => setGoogleMsg(null)}>Ok</button></div>}
      {route.name === 'hub' && <Themed game={null}><HubPage /><Tour /></Themed>}
      {route.name === 'home' && <Themed game={route.game}><HomePage game={route.game} key={route.game} /></Themed>}
      {route.name === 'campaign' && <ByGame key={route.id} be={be} campaignId={route.id}
        dh={() => <CampaignPage id={route.id} tab={route.tab} />} ws={() => <WsCampaignPage id={route.id} tab={route.tab} />} tt={() => <TtCampaignPage id={route.id} tab={route.tab} />} kb={() => <KbCampaignPage id={route.id} tab={route.tab} />} />}
      {route.name === 'wizard' && <ByGame key={'w' + route.campaignId} be={be} campaignId={route.campaignId}
        dh={() => <WizardPage campaignId={route.campaignId} />} ws={() => <WsWizardPage campaignId={route.campaignId} />} tt={() => <TtWizardPage campaignId={route.campaignId} />} kb={() => <KbWizardPage campaignId={route.campaignId} />} />}
      {route.name === 'character' && <ByGame key={route.id} be={be} characterId={route.id}
        dh={() => <CharacterPage id={route.id} />} ws={() => <WsCharacterPage id={route.id} />} tt={() => <TtCharacterPage id={route.id} />} kb={() => <KbCharacterPage id={route.id} />} />}
      </>}
    </AppCtx.Provider>
  )
}

function Themed({ game, children }: { game: 'daggerheart' | 'wildsea' | 'totem' | 'kob' | null; children: React.ReactNode }) {
  useGameTheme(game)
  return <>{children}</>
}

/** Sceglie le pagine del gioco giusto (Daggerheart o The Wildsea) e i suoi colori. */
function ByGame({ be, campaignId, characterId, dh, ws, tt, kb }: { be: Backend; campaignId?: string; characterId?: string; dh: () => React.ReactNode; ws: () => React.ReactNode; tt: () => React.ReactNode; kb: () => React.ReactNode }) {
  const { game, error } = useGameOf(be, { campaignId, characterId })
  useGameTheme(game)
  if (error) return <div className="center-screen"><p className="error">{error}</p><a href="#/">Torna all’inizio</a></div>
  if (!game) return <div className="center-screen"><Spinner /></div>
  return <>{game === 'wildsea' ? ws() : game === 'totem' ? tt() : game === 'kob' ? kb() : dh()}</>
}

function NotConfigured() {
  return (
    <main className="center-screen narrow">
      <h1 className="brand">GdR Companion</h1>
      <p>Manca la configurazione di Supabase.</p>
      <p className="hint">Crea il file <code>.env.local</code> nella cartella del progetto con <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> (li trovi in Supabase, Project Settings, API), poi riavvia <code>npm run dev</code>.</p>
    </main>
  )
}
