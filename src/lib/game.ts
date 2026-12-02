import { useEffect, useState } from 'react'
import type { Backend } from './types'
import type { WsGame } from './wildsea'

const KEY = 'gameOf'
const cache: Record<string, WsGame> = (() => { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}') } catch { return {} } })()
export function rememberGame(id: string, game: WsGame | undefined) {
  cache[id] = game ?? 'daggerheart'
  try { sessionStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* niente */ }
}

/** Gioco di una campagna o di un personaggio: serve per scegliere pagine e colori. */
export function useGameOf(be: Backend, what: { campaignId?: string; characterId?: string }) {
  const key = what.campaignId ?? what.characterId ?? ''
  const [game, setGame] = useState<WsGame | null>(cache[key] ?? null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (cache[key]) { setGame(cache[key]); return }
    let alive = true
    const p = what.campaignId
      ? be.getCampaign(what.campaignId).then(c => c.game ?? 'daggerheart')
      : be.getCharacter(what.characterId!).then(c => { const g = (c.data as { game?: string })?.game; return (g === 'wildsea' || g === 'totem' || g === 'kob' ? g : 'daggerheart') as WsGame })
    p.then(g => { if (!alive) return; rememberGame(key, g); setGame(g) }).catch(e => alive && setError(e.message))
    return () => { alive = false }
  }, [be, key])
  return { game, error }
}

/** Colori del gioco: classe sul body (theme-ws per The Wildsea, theme-gc per le schermate comuni). */
export function useGameTheme(game: WsGame | null | undefined) {
  useEffect(() => {
    document.body.classList.toggle('theme-ws', game === 'wildsea')
    document.body.classList.toggle('theme-tt', game === 'totem')
    document.body.classList.toggle('theme-kb', game === 'kob')
    document.body.classList.toggle('theme-gc', !game)
    const color = { wildsea: '#0E1712', totem: '#0B0A0E', kob: '#0E1526', daggerheart: '#16111F' }[game ?? ''] ?? '#11131F'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
  }, [game])
}
