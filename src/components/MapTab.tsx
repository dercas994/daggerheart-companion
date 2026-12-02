import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../App'
import { useLiveList } from '../lib/liveList'
import { prepareImage } from '../lib/image'
import { imageSrc } from '../lib/drive'
import type { Character, GameMap, MapToken, MapLive } from '../lib/types'
import { MediaImg } from './Gallery'
import { ErrorLine, Sheet, Stepper, useAsync, useToast } from './ui'

/*
 * Mappa condivisa. Il master carica un'immagine e la mette "in tavola"; sopra ci sono i segnalini.
 * Ognuno muove il proprio PG, il master muove tutto. Mentre trascini, la posizione viaggia sul
 * canale in diretta (gli altri vedono il segnalino scivolare); quando lasci si salva.
 */

const COLORS = ['#C9A227', '#D2861D', '#DE5C44', '#B85EC6', '#7C5CE0', '#4282CC', '#2C948A', '#61A03E', '#8B8794']
const BASE = 0.075 // diametro del segnalino rispetto al lato corto della mappa
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const initials = (s: string) => s.trim().split(/\s+/).slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || '?'
const err = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function MapTab({ campaignId, isGm, characters }: { campaignId: string; isGm: boolean; characters: Character[] }) {
  const { be, user } = useApp()
  const toast = useToast()
  const maps = useLiveList<GameMap>(be, campaignId, id => be.listMaps(id), 'onMaps')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const active = maps.items.find(m => m.active) ?? null
  // il master può guardare (e preparare) anche una mappa non in tavola
  const map = isGm ? (maps.items.find(m => m.id === pickedId) ?? active ?? maps.items[0] ?? null) : active

  if (maps.loading) return null
  return (
    <section className="map-tab">
      {isGm && (
        <div className="map-bar">
          {maps.items.length > 0 && (
            <select aria-label="Mappa" value={map?.id ?? ''} onChange={e => setPickedId(e.target.value)}>
              {maps.items.map(m => <option key={m.id} value={m.id}>{m.title || 'Mappa'}{m.active ? ' (in tavola)' : ''}</option>)}
            </select>
          )}
          <button className="btn btn-ghost small" onClick={() => setAdding(true)}>Nuova mappa</button>
        </div>
      )}
      {!map && (isGm
        ? <div className="map-empty"><p>Carica l’immagine di un luogo (una taverna, un dungeon, il ponte della nave) e mettila in tavola: i giocatori la vedono subito e muovono i loro segnalini.</p><button className="btn btn-primary" onClick={() => setAdding(true)}>Carica una mappa</button></div>
        : <p className="empty">Il master non ha ancora messo una mappa in tavola. Quando lo fa, la vedi qui e puoi muovere il tuo personaggio.</p>)}
      {map && <MapBoard key={map.id} map={map} isGm={isGm} characters={characters} userId={user.id}
        onError={e => toast({ text: err(e), tone: 'error' })} reloadMaps={maps.reload} />}
      {isGm && <NewMapSheet open={adding} onClose={() => setAdding(false)} campaignId={campaignId} first={maps.items.length === 0}
        onAdded={m => { setPickedId(m.id); maps.reload() }} />}
    </section>
  )
}

function NewMapSheet({ open, onClose, campaignId, first, onAdded }: { open: boolean; onClose: () => void; campaignId: string; first: boolean; onAdded: (m: GameMap) => void }) {
  const { be } = useApp()
  const media = useLiveList(be, campaignId, id => be.listMedia(id), 'onMedia')
  const images = media.items.filter(m => m.kind === 'image')
  const [title, setTitle] = useState('')
  const act = useAsync()
  async function create(url: string, t: string) {
    const m = await act.run(async () => {
      const made = await be.addMap(campaignId, t.trim() || 'Mappa', url)
      if (first) await be.setActiveMap(made.id)
      return made
    })
    if (m) { onAdded(m); setTitle(''); onClose() }
  }
  async function upload(f: File | undefined) {
    if (!f) return
    const url = await act.run(async () => {
      const img = await prepareImage(f, 2400, 0.85)
      return be.uploadMedia(campaignId, img, f.name.replace(/\.\w+$/, '') + '.jpg')
    })
    if (url) await create(url, title || f.name.replace(/\.\w+$/, ''))
  }
  return (
    <Sheet open={open} onClose={onClose} title="Nuova mappa">
      <label className="field"><span>Nome</span><input value={title} onChange={e => setTitle(e.target.value)} placeholder="La Taverna del Cervo" /></label>
      <label className="btn btn-primary map-upload">
        {act.busy ? 'Carico…' : 'Carica un’immagine'}
        <input type="file" accept="image/*" hidden disabled={act.busy} onChange={e => upload(e.target.files?.[0])} />
      </label>
      <ErrorLine error={act.error} />
      {images.length > 0 && <>
        <p className="field-title">Oppure scegli dalla Galleria</p>
        <div className="map-pick">
          {images.map(m => (
            <button key={m.id} type="button" disabled={act.busy} onClick={() => create(imageSrc(m, 2400), title || m.title)}>
              <MediaImg m={m} width={300} loading="lazy" />
              <span>{m.title}</span>
            </button>
          ))}
        </div>
      </>}
    </Sheet>
  )
}

function MapBoard({ map, isGm, characters, userId, onError, reloadMaps }: {
  map: GameMap; isGm: boolean; characters: Character[]; userId: string; onError: (e: unknown) => void; reloadMaps: () => void
}) {
  const { be } = useApp()
  const [tokens, setTokens] = useState<MapToken[]>([])
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null)
  const [view, setView] = useState({ x: 0, y: 0, s: 1 })
  const [editing, setEditing] = useState<MapToken | null>(null)
  const [npc, setNpc] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const viewRef = useRef<HTMLDivElement>(null)
  const dragging = useRef<{ id: string; pid: number; sx: number; sy: number; moved: boolean; last: number } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ d: number; mx: number; my: number; view: typeof view } | null>(null)
  const live = useRef<MapLive | null>(null)
  const viewNow = useRef(view); viewNow.current = view

  // segnalini + aggiornamenti dal database + canale in diretta
  useEffect(() => {
    let alive = true
    be.listTokens(map.id).then(t => alive && setTokens(t)).catch(onError)
    const off = be.subscribe(map.campaign_id, {
      onMapToken: t => { if (t.map_id !== map.id || dragging.current?.id === t.id) return; setTokens(ts => ts.some(x => x.id === t.id) ? ts.map(x => x.id === t.id ? t : x) : [...ts, t]) },
      onMapTokenDelete: id => setTokens(ts => ts.filter(x => x.id !== id)),
    })
    live.current = be.mapLive(map.campaign_id, (id, x, y) => {
      if (dragging.current?.id === id) return
      setTokens(ts => ts.map(t => t.id === id ? { ...t, x, y } : t))
    })
    return () => { alive = false; off(); live.current?.close(); live.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [be, map.id])

  const fit = useCallback(() => {
    const el = viewRef.current
    if (!el || !nat) return
    const W = el.clientWidth, H = el.clientHeight
    const s = Math.min(W / nat.w, H / nat.h)
    setView({ s, x: (W - nat.w * s) / 2, y: (H - nat.h * s) / 2 })
  }, [nat])
  useEffect(() => { fit() }, [fit])
  useEffect(() => { window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit) }, [fit])

  const short = nat ? Math.min(nat.w, nat.h) : 1000
  const [boxW, setBoxW] = useState(0)
  useEffect(() => { const el = viewRef.current; if (!el) return; const ro = new ResizeObserver(() => setBoxW(el.clientWidth)); ro.observe(el); return () => ro.disconnect() }, [])
  const boxH = nat && boxW ? Math.max(320, Math.min(window.innerHeight * 0.72, boxW * nat.h / nat.w + 40)) : undefined
  useEffect(() => { fit() }, [boxH, fit])
  const minS = () => { const el = viewRef.current; return el && nat ? Math.min(el.clientWidth / nat.w, el.clientHeight / nat.h) * 0.5 : 0.05 }
  const zoomAt = (cx: number, cy: number, f: number) => {
    setView(v => {
      const s = clamp(v.s * f, minS(), 6)
      const k = s / v.s
      return { s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k }
    })
  }
  const toMap = (clientX: number, clientY: number) => {
    const r = viewRef.current!.getBoundingClientRect(), v = viewNow.current
    return { x: clamp((clientX - r.left - v.x) / v.s / (nat?.w ?? 1), 0, 1), y: clamp((clientY - r.top - v.y) / v.s / (nat?.h ?? 1), 0, 1) }
  }
  const canMove = (t: MapToken) => isGm || (!map.locked && !!t.character_id && characters.some(c => c.id === t.character_id && c.owner_id === userId))

  function down(e: React.PointerEvent) {
    const el = viewRef.current!
    el.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const tokId = (e.target as HTMLElement).closest<HTMLElement>('[data-token]')?.dataset.token
    const tok = tokId ? tokens.find(t => t.id === tokId) : null
    if (tok && pointers.current.size === 1 && (canMove(tok) || isGm)) {
      dragging.current = { id: tok.id, pid: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, last: 0 }
      return
    }
    if (pointers.current.size === 2) {
      dragging.current = null
      const [a, b] = [...pointers.current.values()]
      const r = el.getBoundingClientRect()
      gesture.current = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, view: viewNow.current }
    }
  }
  function move(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const d = dragging.current
    if (d && d.pid === e.pointerId) {
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return
      const tok = tokens.find(t => t.id === d.id)
      if (!tok || !canMove(tok)) return
      d.moved = true
      const p = toMap(e.clientX, e.clientY)
      setTokens(ts => ts.map(t => t.id === d.id ? { ...t, x: p.x, y: p.y } : t))
      const now = performance.now()
      if (now - d.last > 70) { d.last = now; live.current?.send(d.id, p.x, p.y) }
      return
    }
    if (pointers.current.size === 2 && gesture.current) {
      const [a, b] = [...pointers.current.values()]
      const r = viewRef.current!.getBoundingClientRect()
      const g = gesture.current
      const s = clamp(g.view.s * Math.hypot(a.x - b.x, a.y - b.y) / g.d, minS(), 6)
      const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top
      const k = s / g.view.s
      setView({ s, x: mx - (g.mx - g.view.x) * k, y: my - (g.my - g.view.y) * k })
      return
    }
    if (pointers.current.size === 1) setView(v => ({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }))
  }
  function up(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) gesture.current = null
    const d = dragging.current
    if (!d || d.pid !== e.pointerId) return
    dragging.current = null
    const tok = tokens.find(t => t.id === d.id)
    if (!tok) return
    if (!d.moved) { if (isGm) setEditing(tok); return }
    const p = toMap(e.clientX, e.clientY)
    live.current?.send(tok.id, p.x, p.y)
    be.moveToken(tok.id, p.x, p.y).catch(er => { onError(er); be.listTokens(map.id).then(setTokens).catch(() => {}) })
  }
  function wheel(e: React.WheelEvent) {
    const r = viewRef.current!.getBoundingClientRect()
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015))
  }

  // aggiunge i PG che non sono ancora sulla mappa, in fila al centro
  async function addParty() {
    const missing = characters.filter(c => !tokens.some(t => t.character_id === c.id))
    if (!missing.length) return
    const n = missing.length, gap = 0.1
    try {
      await be.addTokens(map, missing.map((c, i) => ({
        character_id: c.id, label: c.name, color: (c.data as { accent?: string })?.accent || COLORS[i % COLORS.length],
        image_url: (c.data as { portrait_url?: string })?.portrait_url || null,
        x: clamp(0.5 + (i - (n - 1) / 2) * gap, 0.05, 0.95), y: 0.5, size: 1,
      })))
      setTokens(await be.listTokens(map.id))
    } catch (e) { onError(e) }
  }
  const missingParty = characters.filter(c => !tokens.some(t => t.character_id === c.id)).length
  const mine = tokens.find(t => t.character_id && characters.some(c => c.id === t.character_id && c.owner_id === userId))

  const ordered = useMemo(() => [...tokens].sort((a, b) => b.size - a.size), [tokens])

  return (
    <>
      <div className="map-tools">
        {isGm ? <>
          {!map.active && <button className="btn btn-primary small" onClick={() => be.setActiveMap(map.id).then(reloadMaps).catch(onError)}>Metti in tavola</button>}
          {map.active && <span className="map-live-tag">In tavola</span>}
          {missingParty > 0 && <button className="btn btn-ghost small" onClick={addParty}>Aggiungi il gruppo</button>}
          <button className="btn btn-ghost small" onClick={() => setNpc(true)}>Aggiungi PNG</button>
          <button className={`btn small ${map.locked ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={map.locked} onClick={() => be.updateMap(map.id, { locked: !map.locked }).then(reloadMaps).catch(onError)}>{map.locked ? 'Movimenti bloccati' : 'Blocca movimenti'}</button>
          <button className="btn btn-ghost small danger-text" onClick={() => setConfirmDel(true)}>Elimina mappa</button>
        </> : <>
          <span className="map-title">{map.title}</span>
          {map.locked ? <span className="map-hint">Il master ha bloccato i movimenti</span>
            : mine ? <span className="map-hint">Trascina il tuo segnalino per muoverti</span>
            : <span className="map-hint">Il master non ha ancora messo il tuo personaggio sulla mappa</span>}
        </>}
        <button className="btn btn-ghost small map-fit" onClick={fit} aria-label="Adatta allo schermo">Adatta</button>
      </div>
      {confirmDel && (
        <div className="map-confirm">
          <p>Eliminare <b>{map.title || 'questa mappa'}</b> con tutti i segnalini?</p>
          <div className="btn-row">
            <button className="btn btn-danger small" onClick={() => be.deleteMap(map).then(() => { setConfirmDel(false); reloadMaps() }).catch(onError)}>Elimina</button>
            <button className="btn btn-ghost small" onClick={() => setConfirmDel(false)}>Annulla</button>
          </div>
        </div>
      )}
      <div ref={viewRef} className={`map-view ${map.locked && !isGm ? 'locked' : ''}`} style={{ height: boxH }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
        <div className="map-stage" style={{ width: nat?.w ?? 0, height: nat?.h ?? 0, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
          <img src={map.image_url} alt={map.title} draggable={false} referrerPolicy="no-referrer"
            onLoad={e => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
          {nat && ordered.map(t => {
            // mai più piccolo di ~28 px sullo schermo, anche a mappa rimpicciolita
            const d = Math.max(short * BASE, 28 / view.s) * t.size
            const movable = canMove(t)
            const me = mine?.id === t.id
            return (
              <div key={t.id} data-token={t.id} className={`map-token ${movable ? 'movable' : ''} ${me ? 'mine' : ''} ${dragging.current?.id === t.id ? 'drag' : ''}`}
                style={{ left: t.x * nat.w, top: t.y * nat.h, width: d, height: d, ['--tok' as string]: t.color, fontSize: d * 0.36 }}
                title={t.label}>
                {t.image_url ? <img src={t.image_url} alt="" draggable={false} /> : <span>{initials(t.label)}</span>}
                <em style={{ fontSize: Math.max(d * 0.22, 11 / view.s) }}>{t.character_id ? t.label.split(/\s+/)[0] : t.label}</em>
              </div>
            )
          })}
        </div>
        {!nat && <p className="map-loading">Carico la mappa…</p>}
      </div>
      {isGm && <TokenSheet token={editing} onClose={() => setEditing(null)} onError={onError} />}
      {isGm && <NpcSheet open={npc} onClose={() => setNpc(false)} map={map} onError={onError} onAdded={() => be.listTokens(map.id).then(setTokens).catch(() => {})} />}
    </>
  )
}

function TokenSheet({ token, onClose, onError }: { token: MapToken | null; onClose: () => void; onError: (e: unknown) => void }) {
  const { be } = useApp()
  const [label, setLabel] = useState('')
  const [size, setSize] = useState(1)
  const [color, setColor] = useState(COLORS[0])
  useEffect(() => { if (token) { setLabel(token.label); setSize(token.size); setColor(token.color) } }, [token])
  if (!token) return null
  const save = () => be.updateToken(token.id, { label: label.trim() || token.label, size, color }).then(onClose).catch(onError)
  return (
    <Sheet open={!!token} onClose={onClose} title={token.label}>
      {!token.character_id && <label className="field"><span>Nome</span><input value={label} onChange={e => setLabel(e.target.value)} /></label>}
      <div className="field"><span>Grandezza</span><Stepper value={Math.round(size * 2)} min={1} max={8} onChange={n => setSize(n / 2)} /><small className="hint"> {size === 1 ? 'normale' : size < 1 ? 'piccolo' : `${size}×`}</small></div>
      <div className="field"><span>Colore</span>
        <div className="map-colors">{COLORS.map(c => <button key={c} type="button" aria-label={c} aria-pressed={color === c} className={color === c ? 'sel' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}</div>
      </div>
      <div className="btn-row">
        <button className="btn btn-primary small" onClick={save}>Salva</button>
        <button className="btn btn-ghost small danger-text" onClick={() => be.deleteToken(token.id).then(onClose).catch(onError)}>Togli dalla mappa</button>
      </div>
    </Sheet>
  )
}

function NpcSheet({ open, onClose, map, onError, onAdded }: { open: boolean; onClose: () => void; map: GameMap; onError: (e: unknown) => void; onAdded: () => void }) {
  const { be } = useApp()
  const [label, setLabel] = useState('')
  const [color, setColor] = useState('#DE5C44')
  const [size, setSize] = useState(1)
  const add = () => {
    if (!label.trim()) return
    be.addTokens(map, [{ character_id: null, label: label.trim(), color, image_url: null, x: 0.5, y: 0.5, size }])
      .then(() => { onAdded(); setLabel(''); onClose() }).catch(onError)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Aggiungi un PNG">
      <label className="field"><span>Nome</span><input value={label} onChange={e => setLabel(e.target.value)} placeholder="Goblin, Capitano Vex, Drago…" onKeyDown={e => e.key === 'Enter' && add()} /></label>
      <div className="field"><span>Grandezza</span><Stepper value={Math.round(size * 2)} min={1} max={8} onChange={n => setSize(n / 2)} /></div>
      <div className="field"><span>Colore</span>
        <div className="map-colors">{COLORS.map(c => <button key={c} type="button" aria-label={c} aria-pressed={color === c} className={color === c ? 'sel' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}</div>
      </div>
      <p className="hint">Compare al centro della mappa: poi trascinalo dove serve.</p>
      <button className="btn btn-primary" disabled={!label.trim()} onClick={add}>Aggiungi</button>
    </Sheet>
  )
}
