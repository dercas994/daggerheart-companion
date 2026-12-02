import { useEffect, useState } from 'react'

// Routing su hash: funziona sia su hosting statico sia dentro l'APK Capacitor.
export type Route =
  | { name: 'hub' }
  | { name: 'home'; game: 'daggerheart' | 'wildsea' | 'totem' | 'kob' }
  | { name: 'campaign'; id: string; tab: CampaignTab }
  | { name: 'wizard'; campaignId: string }
  | { name: 'character'; id: string }
  | { name: 'privacy' }
  | { name: 'screen'; code: string }

export type CampaignTab = 'tavolo' | 'mappa' | 'scontro' | 'homebrew' | 'storia' | 'galleria' | 'musica' | 'nave' | 'lucciola' | 'spirito' | 'scuola' | 'appunti' | 'materiali' | 'calendario'
const TABS: CampaignTab[] = ['tavolo', 'mappa', 'scontro', 'homebrew', 'storia', 'galleria', 'musica', 'nave', 'lucciola', 'spirito', 'scuola', 'appunti', 'materiali', 'calendario']

export function parse(hash: string): Route {
  const p = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (p[0] === 'c' && p[1] && p[2] === 'nuovo') return { name: 'wizard', campaignId: p[1] }
  if (p[0] === 'c' && p[1]) return { name: 'campaign', id: p[1], tab: TABS.includes(p[2] as CampaignTab) ? p[2] as CampaignTab : 'tavolo' }
  if (p[0] === 'pg' && p[1]) return { name: 'character', id: p[1] }
  if (p[0] === 'privacy') return { name: 'privacy' }
  if (p[0] === 'schermo') return { name: 'screen', code: p[1] ?? '' }
  if (p[0] === 'dh') return { name: 'home', game: 'daggerheart' }
  if (p[0] === 'ws') return { name: 'home', game: 'wildsea' }
  if (p[0] === 'tt') return { name: 'home', game: 'totem' }
  if (p[0] === 'kob') return { name: 'home', game: 'kob' }
  return { name: 'hub' }
}

export const go = (path: string) => { location.hash = path }

export function useRoute() {
  const [route, setRoute] = useState<Route>(() => parse(location.hash))
  useEffect(() => {
    const f = () => {
      const next = parse(location.hash)
      setRoute(prev => {
        // cambiare scheda della campagna non riporta in cima la pagina
        if (!(prev.name === 'campaign' && next.name === 'campaign' && prev.id === next.id)) window.scrollTo(0, 0)
        return next
      })
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return route
}

/** Schede che il master può spegnere per una campagna, dalla finestra "Gestisci". */
export const OPTIONAL_TABS: { id: CampaignTab; label: string; what: string }[] = [
  { id: 'mappa', label: 'Mappa', what: 'mappe con segnalini, nebbia e muri' },
  { id: 'galleria', label: 'Galleria', what: 'immagini della campagna' },
  { id: 'musica', label: 'Musica', what: 'brani e atmosfere da far partire al tavolo' },
  { id: 'materiali', label: 'Materiali', what: 'lettere, indizi e oggetti da consegnare' },
  { id: 'storia', label: 'Storia', what: 'resoconti delle sessioni' },
  { id: 'appunti', label: 'Appunti', what: 'note del master e dei giocatori' },
  { id: 'calendario', label: 'Calendario', what: 'date proposte e sessioni fissate' },
]
