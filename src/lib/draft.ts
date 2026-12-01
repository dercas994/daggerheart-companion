import { useEffect, useRef, useState } from 'react'
import type { Backend } from './types'

/**
 * Bozza della creazione del personaggio: si salva da sola mentre si compila
 * e si riprende riaprendo la creazione. Sul server resta 7 giorni.
 */
export function useDraft<T>(be: Backend, campaignId: string, game: string, state: T, name: string, restore: (s: T) => void) {
  const [ready, setReady] = useState(false)
  const restoreRef = useRef(restore)
  restoreRef.current = restore
  const touched = useRef(false)
  const done = useRef(false)
  const json = JSON.stringify(state)
  const first = useRef<string | null>(null)

  useEffect(() => {
    let alive = true
    be.getDraft(campaignId).then(d => { if (alive && d?.state) restoreRef.current(d.state as T) }).catch(() => {}).finally(() => { if (alive) setReady(true) })
    return () => { alive = false }
  }, [be, campaignId])

  useEffect(() => {
    if (!ready || done.current) return
    if (first.current === null) { first.current = json; return }
    if (json === first.current && !touched.current) return
    touched.current = true
    const t = setTimeout(() => { if (!done.current) be.saveDraft(campaignId, game, name.trim(), JSON.parse(json)).catch(() => {}) }, 800)
    return () => clearTimeout(t)
  }, [ready, json, name, be, campaignId, game])

  /** Il personaggio è stato creato: la bozza non serve più. */
  const finish = () => { done.current = true; be.deleteDraft(campaignId).catch(() => {}) }
  return { ready, finish }
}
