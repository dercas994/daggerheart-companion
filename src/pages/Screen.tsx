import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Backend, MapToken, ScreenState } from '../lib/types'
import { FogLayer, fogBytes, fogRevealed, fogSee } from '../components/MapFog'
import { wallBytes, type Walls } from '../lib/mapWalls'

/*
 * Schermo esterno: una pagina senza accesso, da aprire su un monitor o una TV.
 * Si inserisce il codice che il master trova nella scheda Mappa e si vede la mappa in tavola,
 * a tutto schermo, come la vedono i giocatori (nebbia compresa), aggiornata in tempo reale.
 */

const KEY = 'gc:screen-code'
const BASE = 0.075
const initials = (s: string) => s.trim().split(/\s+/).slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || '?'

export function ScreenPage({ be, code: fromUrl }: { be: Backend; code: string }) {
  const [code, setCode] = useState(() => (fromUrl || localStorage.getItem(KEY) || '').toUpperCase())
  const [input, setInput] = useState(code)
  const [st, setSt] = useState<ScreenState | null>(null)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(!!code)

  useEffect(() => { document.body.classList.add('screen-mode'); return () => document.body.classList.remove('screen-mode') }, [])

  // aggiornamento: ogni 2 secondi lo stato salvato; i movimenti in diretta arrivano dal canale
  useEffect(() => {
    if (!code) return
    let alive = true, t = 0
    const tick = async () => {
      try {
        const s = await be.screenState(code)
        if (!alive) return
        if (!s) { setError('Codice non valido: controlla quello nella scheda Mappa del master.'); setCode(''); localStorage.removeItem(KEY); return }
        localStorage.setItem(KEY, code)
        setError(''); setSt(s)
      } catch { /* rete assente: riprovo */ }
      finally { if (alive) { setChecking(false); t = window.setTimeout(tick, 2000) } }
    }
    tick()
    return () => { alive = false; clearTimeout(t) }
  }, [be, code])

  if (!code || (!st && !checking)) {
    return (
      <div className="screen-gate">
        <img src="./logo.svg" alt="" className="screen-logo" />
        <h1>Schermo della mappa</h1>
        <p>Inserisci il codice che il master trova nella scheda <b>Mappa</b>, alla voce <b>Schermo esterno</b>.</p>
        <form onSubmit={e => { e.preventDefault(); const c = input.trim().toUpperCase(); if (c) { setChecking(true); setCode(c) } }}>
          <input value={input} onChange={e => setInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            placeholder="CODICE" aria-label="Codice dello schermo" autoFocus inputMode="text" autoCapitalize="characters" spellCheck={false} />
          <button className="btn btn-primary" disabled={input.length < 6}>Apri la mappa</button>
        </form>
        {error && <p className="error">{error}</p>}
      </div>
    )
  }
  if (!st) return <div className="screen-gate"><p>Collegamento…</p></div>
  return <ScreenMap be={be} st={st} onExit={() => { localStorage.removeItem(KEY); setCode(''); setSt(null); location.hash = '#/schermo' }} />
}

function ScreenMap({ be, st, onExit }: { be: Backend; st: ScreenState; onExit: () => void }) {
  const map = st.map
  const [tokens, setTokens] = useState<MapToken[]>(st.tokens)
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null)
  const [view, setView] = useState({ x: 0, y: 0, s: 1 })
  const [chrome, setChrome] = useState(true)
  const boxRef = useRef<HTMLDivElement>(null)
  const bits = useRef<Uint8Array>(fogBytes(map?.fog_cols ?? 1, map?.fog_rows ?? 1, map?.fog ?? null))
  const [fogVer, setFogVer] = useState(0)
  const mapRef = useRef(map); mapRef.current = map
  const walls: Walls | null = useMemo(() => map?.walls ? { b: wallBytes(map.wall_cols ?? 160, map.wall_rows ?? 100, map.walls), cols: map.wall_cols ?? 160, rows: map.wall_rows ?? 100 } : null, [map?.walls, map?.wall_cols, map?.wall_rows])
  const wallsRef = useRef(walls); wallsRef.current = walls
  const rooms = useMemo(() => {
    if (!map?.rooms || map.room_reveal === false) return null
    const b = new Uint8Array(map.fog_cols * map.fog_rows)
    for (let i = 0; i < b.length && i * 2 < map.rooms.length; i++) b[i] = parseInt(map.rooms.slice(i * 2, i * 2 + 2), 16) || 0
    return b
  }, [map?.rooms, map?.room_reveal, map?.fog_cols, map?.fog_rows])
  const roomsRef = useRef(rooms); roomsRef.current = rooms

  // stato salvato (polling): i segnalini mossi in diretta da poco restano dove li ha portati il canale
  const liveAt = useRef(new Map<string, number>())
  useEffect(() => {
    const now = Date.now()
    setTokens(prev => st.tokens.map(t => {
      const p = prev.find(z => z.id === t.id)
      return p && now - (liveAt.current.get(t.id) ?? 0) < 3000 ? { ...t, x: p.x, y: p.y } : t
    }))
  }, [st.tokens])
  useEffect(() => {
    if (!map) return
    bits.current = fogBytes(map.fog_cols, map.fog_rows, map.fog)
    setFogVer(v => v + 1)
  }, [map?.id, map?.fog, map?.fog_cols, map?.fog_rows]) // eslint-disable-line react-hooks/exhaustive-deps

  // movimenti e pennellate in diretta
  useEffect(() => {
    const live = be.mapLive(st.campaign_id, {
      onMove: (id, x, y) => setTokens(ts => {
        liveAt.current.set(id, Date.now())
        const t = ts.find(z => z.id === id), m = mapRef.current
        if (t?.character_id && m?.fog_on && m.fog_auto > 0 && fogSee(bits.current, m.fog_cols, m.fog_rows, x, y, m.fog_auto, wallsRef.current, roomsRef.current)) setFogVer(v => v + 1)
        return ts.map(z => z.id === id ? { ...z, x, y } : z)
      }),
      onFog: (mapId, hex) => {
        const m = mapRef.current
        if (!m || m.id !== mapId) return
        bits.current = fogBytes(m.fog_cols, m.fog_rows, hex); setFogVer(v => v + 1)
      },
    })
    return () => live.close()
  }, [be, st.campaign_id])

  const fit = useCallback(() => {
    const el = boxRef.current
    if (!el || !nat) return
    const W = el.clientWidth, H = el.clientHeight
    const s = Math.min(W / nat.w, H / nat.h)
    setView({ s, x: (W - nat.w * s) / 2, y: (H - nat.h * s) / 2 })
  }, [nat])
  useEffect(() => { fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit) }, [fit])

  // schermo sempre acceso, comandi che spariscono da soli
  useEffect(() => {
    let lock: any = null
    const req = async () => { try { lock = await (navigator as any).wakeLock?.request('screen') } catch { /* niente */ } }
    req()
    const vis = () => { if (document.visibilityState === 'visible') req() }
    document.addEventListener('visibilitychange', vis)
    return () => { document.removeEventListener('visibilitychange', vis); lock?.release?.().catch(() => {}) }
  }, [])
  useEffect(() => {
    if (!chrome) return
    const t = setTimeout(() => setChrome(false), 4000)
    return () => clearTimeout(t)
  }, [chrome])

  const full = () => {
    const d = document as any
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen ?? d.webkitExitFullscreen)?.call(d)
    else { const e = document.documentElement as any; (e.requestFullscreen ?? e.webkitRequestFullscreen)?.call(e) }
  }

  const short = nat ? Math.min(nat.w, nat.h) : 1000
  const fogOn = !!map?.fog_on
  const seen = (t: MapToken) => !map || tokens.some(p => p.character_id && ((p.x - t.x) * map.fog_cols) ** 2 + ((p.y - t.y) * map.fog_rows) ** 2 <= map.fog_auto ** 2)

  return (
    <div className={`screen ${chrome ? 'chrome' : ''}`} onPointerMove={() => setChrome(true)} onClick={() => setChrome(true)}>
      <div ref={boxRef} className="screen-box">
        {!map && (
          <div className="screen-wait">
            <img src="./logo.svg" alt="" className="screen-logo" />
            <h1>{st.campaign_name}</h1>
            <p>In attesa che il master metta una mappa in tavola…</p>
          </div>
        )}
        {map && (
          <div className="map-stage" style={{ width: nat?.w ?? 0, height: nat?.h ?? 0, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
            <img key={map.image_url} src={map.image_url} alt={map.title} draggable={false} referrerPolicy="no-referrer"
              onLoad={e => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
            {nat && fogOn && <FogLayer bits={bits.current} version={fogVer} cols={map.fog_cols} rows={map.fog_rows} w={nat.w} h={nat.h} gm={false}
              vision={map.fog_auto > 0 && map.dim_explored !== false ? tokens.filter(t => t.character_id).map(t => ({ x: t.x, y: t.y })) : null} radius={map.fog_auto} walls={walls} wallsVer={map.walls?.length ?? 0} rooms={rooms}
              px={Math.round(nat.w * view.s * (window.devicePixelRatio || 1) / 200) * 200} />}
            {nat && [...tokens].sort((a, b) => b.size - a.size).map(t => {
              const d = Math.max(short * BASE, 40 / view.s) * t.size
              const hidden = fogOn && !t.character_id && (!fogRevealed(bits.current, map.fog_cols, map.fog_rows, t.x, t.y) || (map.fog_auto > 0 && map.dim_explored !== false && !seen(t)))
              return (
                <div key={t.id} className={`map-token screen-token ${hidden ? 'fogged' : ''}`}
                  style={{ left: t.x * nat.w, top: t.y * nat.h, width: d, height: d, ['--tok' as string]: t.color, fontSize: d * 0.36 }}>
                  {t.image_url ? <img src={t.image_url} alt="" draggable={false} /> : <span>{initials(t.label)}</span>}
                  <em style={{ fontSize: Math.max(d * 0.22, 15 / view.s) }}>{t.character_id ? t.label.split(/\s+/)[0] : t.label}</em>
                </div>
              )
            })}
          </div>
        )}
      </div>
      <div className="screen-bar">
        <span>{st.campaign_name}{map?.title ? `: ${map.title}` : ''}</span>
        <button className="btn btn-ghost small" onClick={full}>Schermo intero</button>
        <button className="btn btn-ghost small" onClick={onExit}>Esci</button>
      </div>
    </div>
  )
}
