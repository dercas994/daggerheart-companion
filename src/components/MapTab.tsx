import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../App'
import { useLiveList } from '../lib/liveList'
import { prepareImage } from '../lib/image'
import { imageSrc } from '../lib/drive'
import type { Character, GameMap, MapToken, MapLive } from '../lib/types'
import { MediaImg } from './Gallery'
import { FogLayer, fogBytes, fogHex, fogPaint, fogRevealed, fogSee } from './MapFog'
import { computeRooms, roomsForFog, detectBuilding, detectWalls, reach, wallBytes, wallHex, wallPaint, type Walls } from '../lib/mapWalls'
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
  const [screen, setScreen] = useState(false)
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
          <button className="btn btn-ghost small" onClick={() => setScreen(true)}>Schermo esterno</button>
        </div>
      )}
      {!map && (isGm
        ? <div className="map-empty"><p>Carica l’immagine di un luogo (una taverna, un dungeon, il ponte della nave). Resta in preparazione, visibile solo a te: quando sei pronto la metti in tavola e i giocatori la vedono.</p><button className="btn btn-primary" onClick={() => setAdding(true)}>Carica una mappa</button></div>
        : <p className="empty">Il master non ha ancora messo una mappa in tavola. Quando lo fa, la vedi qui e puoi muovere il tuo personaggio.</p>)}
      {map && <MapBoard key={map.id} map={map} isGm={isGm} characters={characters} userId={user.id}
        onError={e => toast({ text: err(e), tone: 'error' })} reloadMaps={maps.reload} />}
      {isGm && <ScreenSheet open={screen} onClose={() => setScreen(false)} campaignId={campaignId} />}
      {isGm && <NewMapSheet open={adding} onClose={() => setAdding(false)} campaignId={campaignId}
        onAdded={m => { setPickedId(m.id); maps.reload() }} />}
    </section>
  )
}

function NewMapSheet({ open, onClose, campaignId, onAdded }: { open: boolean; onClose: () => void; campaignId: string; onAdded: (m: GameMap) => void }) {
  const { be } = useApp()
  const media = useLiveList(be, campaignId, id => be.listMedia(id), 'onMedia')
  const images = media.items.filter(m => m.kind === 'image')
  const [title, setTitle] = useState('')
  const act = useAsync()
  async function create(url: string, t: string) {
    // la mappa nuova resta in preparazione: in tavola la mette il master quando vuole
    const m = await act.run(() => be.addMap(campaignId, t.trim() || 'Mappa', url))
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
  const [pcPick, setPcPick] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const viewRef = useRef<HTMLDivElement>(null)
  const dragging = useRef<{ id: string; pid: number; sx: number; sy: number; moved: boolean; last: number; path: number[]; cx?: number; cy?: number } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ d: number; mx: number; my: number; view: typeof view } | null>(null)
  const live = useRef<MapLive | null>(null)
  const viewNow = useRef(view)
  const stageRef = useRef<HTMLDivElement>(null)
  const commitT = useRef(0)
  // durante i gesti muovo la mappa direttamente (niente ridisegno di React a ogni movimento del dito)
  const setViewFast = (v: typeof view) => {
    viewNow.current = v
    if (stageRef.current) stageRef.current.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.s})`
    clearTimeout(commitT.current)
    commitT.current = window.setTimeout(() => setView(viewNow.current), 160)
  }
  useEffect(() => { viewNow.current = view }, [view])
  const mapRef = useRef(map); mapRef.current = map
  // nebbia
  const [tool, setTool] = useState<'move' | 'svela' | 'copri' | 'muro' | 'gomma' | 'stanza' | 'nostanza'>('move')
  const [wallsOpen, setWallsOpen] = useState(false)
  const walls = useRef<Walls | null>(null)
  const [wallVer, setWallVer] = useState(0)
  useEffect(() => {
    if (painting.current && (tool === 'muro' || tool === 'gomma')) return
    walls.current = map.walls ? { b: wallBytes(map.wall_cols ?? 160, map.wall_rows ?? 100, map.walls), cols: map.wall_cols ?? 160, rows: map.wall_rows ?? 100 } : null
    setWallVer(v => v + 1)
  }, [map.walls, map.wall_cols, map.wall_rows]) // eslint-disable-line react-hooks/exhaustive-deps
  // stanze: il master le calcola dai muri e le salva; i giocatori le leggono dalla mappa
  const roomsWall = useMemo(() => (isGm && walls.current ? computeRooms(walls.current) : null), [isGm, wallVer]) // eslint-disable-line react-hooks/exhaustive-deps
  // stanze ritoccate a mano: le tengo in un array modificabile (si ridisegna con roomVer)
  const manualRooms = useRef<Uint8Array | null>(null)
  const [roomVer, setRoomVer] = useState(0)
  useEffect(() => {
    if (painting.current && (tool === 'stanza' || tool === 'nostanza')) return
    const b = new Uint8Array(map.fog_cols * map.fog_rows)
    if (map.rooms) for (let i = 0; i < b.length && i * 2 < map.rooms.length; i++) b[i] = parseInt(map.rooms.slice(i * 2, i * 2 + 2), 16) || 0
    manualRooms.current = b
    setRoomVer(v => v + 1)
  }, [map.rooms, map.fog_cols, map.fog_rows]) // eslint-disable-line react-hooks/exhaustive-deps
  const allRooms = useMemo<Uint8Array | null>(() => {
    if (isGm && !map.rooms_manual) return roomsWall && walls.current ? roomsForFog(roomsWall.labels, walls.current, map.fog_cols, map.fog_rows) : null
    return map.rooms || map.rooms_manual ? manualRooms.current : null
  }, [isGm, roomsWall, map.rooms, map.rooms_manual, map.fog_cols, map.fog_rows, roomVer]) // eslint-disable-line react-hooks/exhaustive-deps
  const rooms = map.room_reveal === false ? null : allRooms
  const roomsRef = useRef(rooms); roomsRef.current = rooms
  useEffect(() => {
    if (!isGm || !map.fog_on || map.rooms_manual) return
    const hex = rooms ? Array.from(rooms, x => x.toString(16).padStart(2, '0')).join('') : null
    if (!rooms && map.room_reveal === false) return
    if ((hex ?? null) === (map.rooms ?? null)) return
    const t = setTimeout(() => be.updateMap(map.id, { rooms: hex }).catch(() => {}), 900)
    return () => clearTimeout(t)
  }, [isGm, rooms, map.fog_on, map.id, map.rooms, map.room_reveal, map.rooms_manual]) // eslint-disable-line react-hooks/exhaustive-deps
  const [placing, setPlacing] = useState<null | { kind: 'pc'; c: Character } | { kind: 'npc'; label: string; color: string; size: number }>(null)
  const [brush, setBrush] = useState(3)
  const [asPlayers, setAsPlayers] = useState(false)
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)
  const bits = useRef<Uint8Array>(fogBytes(map.fog_cols, map.fog_rows, map.fog))
  const [fogVer, setFogVer] = useState(0)
  const painting = useRef<{ pid: number; last: number } | null>(null)
  const paintRoom = useRef<number | null>(null)
  const manualDirty = useRef(false)
  useEffect(() => {
    if (painting.current) return
    bits.current = fogBytes(map.fog_cols, map.fog_rows, map.fog)
    setFogVer(v => v + 1)
  }, [map.fog, map.fog_cols, map.fog_rows])
  const fogOn = map.fog_on
  const roomTool = tool === 'stanza' || tool === 'nostanza'
  const wallTool = tool === 'muro' || tool === 'gomma' || roomTool
  const painter = isGm && ((fogOn && (tool === 'svela' || tool === 'copri')) || (wallsOpen && wallTool))

  // segnalini + aggiornamenti dal database + canale in diretta
  useEffect(() => {
    let alive = true
    be.listTokens(map.id).then(t => alive && setTokens(t)).catch(onError)
    const off = be.subscribe(map.campaign_id, {
      onMapToken: t => { if (t.map_id !== map.id || dragging.current?.id === t.id) return; setTokens(ts => ts.some(x => x.id === t.id) ? ts.map(x => x.id === t.id ? t : x) : [...ts, t]) },
      onMapTokenDelete: id => setTokens(ts => ts.filter(x => x.id !== id)),
    })
    live.current = be.mapLive(map.campaign_id, {
      onMove: (id, x, y) => {
        if (dragging.current?.id === id) return
        setTokens(ts => {
          const t = ts.find(z => z.id === id)
          const m = mapRef.current
          if (t?.character_id && m.fog_on && m.fog_auto > 0 && fogSee(bits.current, m.fog_cols, m.fog_rows, x, y, m.fog_auto, walls.current, roomsRef.current)) setFogVer(v => v + 1)
          return ts.map(z => z.id === id ? { ...z, x, y } : z)
        })
      },
      onFog: (mapId, hex) => {
        if (mapId !== map.id || painting.current) return
        bits.current = fogBytes(map.fog_cols, map.fog_rows, hex)
        setFogVer(v => v + 1)
      },
    })
    return () => { alive = false; off(); live.current?.close(); live.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [be, map.id])

  const fit = useCallback(() => {
    const el = viewRef.current
    if (!el || !nat) return
    const W = el.clientWidth, H = el.clientHeight
    const s = Math.min(W / nat.w, H / nat.h)
    const v = { s, x: (W - nat.w * s) / 2, y: (H - nat.h * s) / 2 }
    viewNow.current = v; setView(v)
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
    const v = viewNow.current
    const s = clamp(v.s * f, minS(), 6)
    const k = s / v.s
    setViewFast({ s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k })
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
    if (placing && pointers.current.size === 1) {
      const p = toMap(e.clientX, e.clientY)
      const what = placing
      setPlacing(null)
      pointers.current.delete(e.pointerId)
      const tok = what.kind === 'pc'
        ? { character_id: what.c.id, label: what.c.name, color: (what.c.data as { accent?: string })?.accent || COLORS[0], image_url: (what.c.data as { portrait_url?: string })?.portrait_url || null, x: p.x, y: p.y, size: 1 }
        : { character_id: null, label: what.label, color: what.color, image_url: null, x: p.x, y: p.y, size: what.size }
      be.addTokens(map, [tok]).then(() => be.listTokens(map.id).then(setTokens)).catch(onError)
      return
    }
    if (painter && pointers.current.size === 1) {
      painting.current = { pid: e.pointerId, last: 0 }
      paintAt(e.clientX, e.clientY)
      return
    }
    if (painting.current && pointers.current.size === 2) { painting.current = null; savePaint() }
    const tokId = (e.target as HTMLElement).closest<HTMLElement>('[data-token]')?.dataset.token
    const tok = tokId ? tokens.find(t => t.id === tokId) : null
    if (tok && pointers.current.size === 1 && (canMove(tok) || isGm)) {
      dragging.current = { id: tok.id, pid: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, last: 0, path: [] }
      return
    }
    if (pointers.current.size === 2) {
      dragging.current = null
      const [a, b] = [...pointers.current.values()]
      const r = el.getBoundingClientRect()
      gesture.current = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, view: viewNow.current }
    }
  }
  function paintAt(cx: number, cy: number) {
    const p = toMap(cx, cy)
    if (roomTool) {
      const R = manualRooms.current ?? (manualRooms.current = new Uint8Array(map.fog_cols * map.fog_rows))
      // al primo tocco del tratto: se parto dentro una stanza la allargo, altrimenti ne creo una nuova
      if (paintRoom.current === null) {
        if (!map.rooms_manual && allRooms) R.set(allRooms)
        const here = R[Math.min(map.fog_rows - 1, Math.floor(p.y * map.fog_rows)) * map.fog_cols + Math.min(map.fog_cols - 1, Math.floor(p.x * map.fog_cols))]
        paintRoom.current = tool === 'nostanza' ? 0 : here || Math.min(255, Math.max(0, ...R) + 1)
      }
      const r = Math.max(1, brush * 0.6), cx = p.x * map.fog_cols, cy = p.y * map.fog_rows
      let changed = false
      for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(map.fog_rows - 1, Math.ceil(cy + r)); j++)
        for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(map.fog_cols - 1, Math.ceil(cx + r)); i++)
          if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= r * r && R[j * map.fog_cols + i] !== paintRoom.current) { R[j * map.fog_cols + i] = paintRoom.current; changed = true }
      if (changed) { manualDirty.current = true; setRoomVer(v => v + 1) }
      return
    }
    if (wallTool) {
      if (!walls.current && nat) { const cols = 160, rows = Math.max(16, Math.round(160 * nat.h / nat.w)); walls.current = { b: wallBytes(cols, rows, null), cols, rows } }
      if (walls.current && wallPaint(walls.current, p.x, p.y, brush * 0.8, tool === 'muro')) setWallVer(v => v + 1)
      return
    }
    if (fogPaint(bits.current, map.fog_cols, map.fog_rows, p.x, p.y, brush, tool === 'svela')) {
      setFogVer(v => v + 1)
      const now = performance.now(), pt = painting.current
      if (pt && now - pt.last > 120) { pt.last = now; live.current?.sendFog(map.id, fogHex(bits.current)) }
    }
  }
  function savePaint() {
    if (roomTool) {
      paintRoom.current = null
      const R = manualRooms.current
      if (R && manualDirty.current) {
        manualDirty.current = false
        be.updateMap(map.id, { rooms: Array.from(R, x => x.toString(16).padStart(2, '0')).join(''), rooms_manual: true }).then(reloadMaps).catch(onError)
      }
      return
    }
    if (!wallTool) return saveFog()
    const w = walls.current
    if (w) be.updateMap(map.id, { walls: wallHex(w.b), wall_cols: w.cols, wall_rows: w.rows }).catch(onError)
  }
  function saveFog() {
    const hex = fogHex(bits.current)
    live.current?.sendFog(map.id, hex)
    be.updateMap(map.id, { fog: hex }).catch(onError)
  }
  function hover(e: React.PointerEvent) {
    if (!painter || e.pointerType === 'touch' && !painting.current) { if (cursor) setCursor(null); return }
    setCursor(toMap(e.clientX, e.clientY))
  }
  function move(e: React.PointerEvent) {
    hover(e)
    if (painting.current?.pid === e.pointerId) { paintAt(e.clientX, e.clientY); return }
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const d = dragging.current
    if (d && d.pid === e.pointerId) {
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return
      const tok = tokens.find(t => t.id === d.id)
      if (!tok || !canMove(tok)) return
      d.moved = true
      const want = toMap(e.clientX, e.clientY)
      const p = isGm ? want : reach(walls.current, tok.x, tok.y, want.x, want.y)
      d.cx = p.x; d.cy = p.y
      if (fogOn && map.fog_auto > 0 && tok.character_id && fogSee(bits.current, map.fog_cols, map.fog_rows, p.x, p.y, map.fog_auto, walls.current, rooms)) { setFogVer(v => v + 1); d.path.push(p.x, p.y) }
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
      setViewFast({ s, x: mx - (g.mx - g.view.x) * k, y: my - (g.my - g.view.y) * k })
      return
    }
    if (pointers.current.size === 1) { const v = viewNow.current; setViewFast({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }) }
  }
  function up(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId)
    if (painting.current?.pid === e.pointerId) { painting.current = null; savePaint(); if (e.pointerType === 'touch') setCursor(null); return }
    if (pointers.current.size < 2) gesture.current = null
    const d = dragging.current
    if (!d || d.pid !== e.pointerId) return
    dragging.current = null
    const tok = tokens.find(t => t.id === d.id)
    if (!tok) return
    if (!d.moved) { if (isGm) setEditing(tok); return }
    const p = d.cx !== undefined ? { x: d.cx, y: d.cy! } : toMap(e.clientX, e.clientY)
    live.current?.send(tok.id, p.x, p.y)
    if (fogOn && map.fog_auto > 0 && tok.character_id && fogSee(bits.current, map.fog_cols, map.fog_rows, p.x, p.y, map.fog_auto, walls.current, rooms)) setFogVer(v => v + 1)
    be.moveToken(tok.id, p.x, p.y, d.path).catch(er => { onError(er); be.listTokens(map.id).then(setTokens).catch(() => {}) })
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

  // con la visione dei PG, un PNG si vede solo se qualche personaggio gli è abbastanza vicino
  const seen = (t: MapToken) => tokens.some(p => p.character_id && ((p.x - t.x) * map.fog_cols) ** 2 + ((p.y - t.y) * map.fog_rows) ** 2 <= map.fog_auto ** 2)
  const ordered = useMemo(() => [...tokens].sort((a, b) => b.size - a.size), [tokens])

  async function toggleFog() {
    if (!nat) return
    if (fogOn) { await be.updateMap(map.id, { fog_on: false }).then(reloadMaps).catch(onError); return }
    const cols = 64, rows = Math.max(8, Math.round(cols * nat.h / nat.w))
    const same = cols === map.fog_cols && rows === map.fog_rows
    await be.updateMap(map.id, { fog_on: true, fog_cols: cols, fog_rows: rows, ...(same ? {} : { fog: null }) }).then(reloadMaps).catch(onError)
    setTool('svela')
  }
  function fillFog(on: boolean) {
    bits.current = new Uint8Array(bits.current.length).fill(on ? 255 : 0)
    setFogVer(v => v + 1)
    saveFog()
  }
  async function toggleVision() {
    const r = map.fog_auto > 0 ? 0 : 6
    if (r) for (const t of tokens) if (t.character_id) fogSee(bits.current, map.fog_cols, map.fog_rows, t.x, t.y, r, walls.current, rooms)
    setFogVer(v => v + 1)
    await be.updateMap(map.id, { fog_auto: r, ...(r ? { fog: fogHex(bits.current) } : {}) }).then(reloadMaps).catch(onError)
  }

  return (
    <>
      <div className="map-tools">
        {isGm ? <>
          {!map.active && <span className="map-prep-tag">In preparazione: la vedi solo tu</span>}
          {!map.active && <button className="btn btn-primary small" onClick={() => be.setActiveMap(map.id).then(reloadMaps).catch(onError)}>Metti in tavola</button>}
          {map.active && <span className="map-live-tag">In tavola</span>}
          {map.active && <button className="btn btn-ghost small" title="Toglie anche i segnalini dei giocatori (i PNG restano)" onClick={async () => {
            // via dal tavolo: i PG tornano "in mano" ai giocatori, i PNG restano dove li hai preparati
            try {
              const pcs = tokens.filter(t => t.character_id)
              for (const t of pcs) await be.deleteToken(t.id)
              setTokens(ts => ts.filter(t => !t.character_id))
              await be.updateMap(map.id, { active: false }); reloadMaps()
            } catch (e) { onError(e) }
          }}>Togli dal tavolo</button>}
          {missingParty > 0 && <button className="btn btn-ghost small" onClick={() => setPcPick(true)}>Metti un PG</button>}
          <button className="btn btn-ghost small" onClick={() => setNpc(true)}>Aggiungi PNG</button>
          <button className={`btn small ${wallsOpen ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={wallsOpen} onClick={() => { setWallsOpen(o => !o); setTool(t => (t === 'muro' || t === 'gomma') ? 'move' : t) }}>Muri</button>
          <button className={`btn small ${map.locked ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={map.locked} onClick={() => be.updateMap(map.id, { locked: !map.locked }).then(reloadMaps).catch(onError)}>{map.locked ? 'Movimenti bloccati' : 'Blocca movimenti'}</button>
          <button className={`btn small ${fogOn ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={fogOn} onClick={toggleFog}>{fogOn ? 'Nebbia accesa' : 'Nebbia'}</button>
          <button className="btn btn-ghost small danger-text" onClick={() => setConfirmDel(true)}>Elimina mappa</button>
        </> : <>
          <span className="map-title">{map.title}</span>
          {map.locked ? <span className="map-hint">Il master ha bloccato i movimenti</span>
            : mine ? <span className="map-hint">Trascina il tuo segnalino per muoverti</span>
            : <span className="map-hint">Il master non ha ancora messo il tuo personaggio sulla mappa</span>}
        </>}
        <button className="btn btn-ghost small map-fit" onClick={fit} aria-label="Adatta allo schermo">Adatta</button>
      </div>
      {placing && (
        <div className="map-placing">
          <span>Tocca la mappa dove mettere <b>{placing.kind === 'pc' ? placing.c.name : placing.label}</b></span>
          <button className="btn btn-ghost small" onClick={() => setPlacing(null)}>Annulla</button>
        </div>
      )}
      {isGm && wallsOpen && (
        <div className="map-fogbar">
          <span className="map-hint">I muri fermano i giocatori e la loro vista; li vedi in rosso solo tu, con le stanze trovate colorate. Dopo il rilevamento ritocca con Disegna muro e Gomma (porte, scale, passaggi).</span>
          <div className="seg" role="group" aria-label="Rileva i muri">
            {([['b', 1, 'Rileva l’edificio'], ['b', 2, 'Più muri'], ['b', 3, 'Ancora di più'], ['l', 1, 'Solo linee scure']] as const).map(([kind, lv, l]) => (
              <button key={kind + lv} disabled={detecting || !nat} onClick={async () => {
                if (!nat) return
                setDetecting(true)
                try {
                  const cols = 160, rows = Math.max(16, Math.round(160 * nat.h / nat.w))
                  const b = kind === 'b' ? await detectBuilding(map.image_url, cols, rows, lv) : await detectWalls(map.image_url, cols, rows, 2)
                  walls.current = { b, cols, rows }; setWallVer(v => v + 1)
                  await be.updateMap(map.id, { walls: wallHex(b), wall_cols: cols, wall_rows: rows })
                } catch (e) { onError(e) } finally { setDetecting(false) }
              }}>{detecting ? 'Cerco…' : l}</button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Pennello muri">
            {(['move', 'muro', 'gomma'] as const).map(t => <button key={t} className={tool === t ? 'sel' : ''} aria-pressed={tool === t} onClick={() => setTool(t)}>{t === 'move' ? 'Muovi' : t === 'muro' ? 'Disegna muro' : 'Gomma'}</button>)}
          </div>
          <div className="seg" role="group" aria-label="Stanze">
            <button className={tool === 'stanza' ? 'sel' : ''} aria-pressed={tool === 'stanza'} onClick={() => setTool('stanza')} title="Parti dentro una stanza per allargarla, fuori per crearne una nuova">Dipingi stanza</button>
            <button className={tool === 'nostanza' ? 'sel' : ''} aria-pressed={tool === 'nostanza'} onClick={() => setTool('nostanza')} title="Le zone cancellate diventano corridoio">Non è stanza</button>
          </div>
          {map.rooms_manual && <button className="btn btn-ghost small" onClick={() => be.updateMap(map.id, { rooms_manual: false }).then(reloadMaps).catch(onError)}>Stanze automatiche</button>}
          {wallTool && <div className="seg" role="group" aria-label="Pennello">
            {[[1.5, 'Fine'], [3, 'Medio'], [6, 'Largo']].map(([r, l]) => <button key={l} className={brush === r ? 'sel' : ''} aria-pressed={brush === r} onClick={() => setBrush(r as number)}>{l}</button>)}
          </div>}
          {map.walls && <button className="btn btn-ghost small danger-text" onClick={() => { walls.current = null; setWallVer(v => v + 1); be.updateMap(map.id, { walls: null }).then(reloadMaps).catch(onError) }}>Togli tutti i muri</button>}
        </div>
      )}
      {isGm && fogOn && (
        <div className="map-fogbar">
          <div className="seg" role="group" aria-label="Strumento">
            {(['move', 'svela', 'copri'] as const).map(t => <button key={t} className={tool === t ? 'sel' : ''} aria-pressed={tool === t} onClick={() => setTool(t)}>{t === 'move' ? 'Muovi' : t === 'svela' ? 'Svela' : 'Copri'}</button>)}
          </div>
          {tool !== 'move' && <div className="seg" role="group" aria-label="Pennello">
            {[[1.5, 'Fine'], [3, 'Medio'], [6, 'Largo']].map(([r, l]) => <button key={l} className={brush === r ? 'sel' : ''} aria-pressed={brush === r} onClick={() => setBrush(r as number)}>{l}</button>)}
          </div>}
          <button className="btn btn-ghost small" onClick={() => fillFog(true)}>Svela tutto</button>
          <button className="btn btn-ghost small" onClick={() => fillFog(false)}>Copri tutto</button>
          <button className={`btn small ${asPlayers ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={asPlayers} onClick={() => setAsPlayers(v => !v)} title="Guarda la nebbia come la vedono i giocatori">{asPlayers ? 'Vista giocatori' : 'Vedi come i giocatori'}</button>
          {map.fog_auto > 0 && map.walls && <button className={`btn small ${map.room_reveal !== false ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={map.room_reveal !== false}
            title="Entrando in una stanza la si vede tutta; nei corridoi si vede solo intorno"
            onClick={() => be.updateMap(map.id, { room_reveal: map.room_reveal === false }).then(reloadMaps).catch(onError)}>{map.room_reveal !== false ? 'Stanze intere: sì' : 'Stanze intere: no'}</button>}
          {map.fog_auto > 0 && <button className={`btn small ${map.dim_explored !== false ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={map.dim_explored !== false}
            title="Le zone già esplorate dove ora non c'è nessuno restano scoperte ma in penombra (i PNG lì non si vedono)"
            onClick={() => be.updateMap(map.id, { dim_explored: map.dim_explored === false }).then(reloadMaps).catch(onError)}>{map.dim_explored !== false ? 'Penombra: sì' : 'Penombra: no'}</button>}
          <button className={`btn small ${map.fog_auto > 0 ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={map.fog_auto > 0} onClick={toggleVision} title="I personaggi svelano da soli la zona intorno a sé mentre si muovono">{map.fog_auto > 0 ? 'Visione dei PG accesa' : 'Visione dei PG'}</button>
        </div>
      )}
      {confirmDel && (
        <div className="map-confirm">
          <p>Eliminare <b>{map.title || 'questa mappa'}</b> con tutti i segnalini?</p>
          <div className="btn-row">
            <button className="btn btn-danger small" onClick={() => be.deleteMap(map).then(() => { setConfirmDel(false); reloadMaps() }).catch(onError)}>Elimina</button>
            <button className="btn btn-ghost small" onClick={() => setConfirmDel(false)}>Annulla</button>
          </div>
        </div>
      )}
      <div ref={viewRef} className={`map-view ${map.locked && !isGm ? 'locked' : ''} ${painter ? 'brush' : ''} ${placing ? 'placing' : ''}`} style={{ height: boxH }} onPointerLeave={() => setCursor(null)}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
        <div ref={stageRef} className="map-stage" style={{ width: nat?.w ?? 0, height: nat?.h ?? 0, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
          <img src={map.image_url} alt={map.title} draggable={false} referrerPolicy="no-referrer"
            onLoad={e => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
          {nat && fogOn && <FogLayer bits={bits.current} version={fogVer} cols={map.fog_cols} rows={map.fog_rows} w={nat.w} h={nat.h} gm={isGm && !asPlayers}
            vision={map.fog_auto > 0 && map.dim_explored !== false ? tokens.filter(t => t.character_id).map(t => ({ x: t.x, y: t.y })) : null} radius={map.fog_auto} walls={walls.current} wallsVer={wallVer} rooms={rooms}
            px={Math.round(nat.w * Math.max(view.s, (boxW || 400) / nat.w) * (window.devicePixelRatio || 1) / 200) * 200} />}
          {nat && isGm && wallsOpen && <WallsOverlay walls={walls.current} ver={wallVer + roomVer * 1000} w={nat.w} h={nat.h} rooms={allRooms} fogCols={map.fog_cols} fogRows={map.fog_rows} />}
          {nat && cursor && painter && <div className={`map-brush ${tool}`} style={{ left: cursor.x * nat.w, top: cursor.y * nat.h, width: (wallTool ? (brush * 1.6 / 160) : (brush * 2 / map.fog_cols)) * nat.w, height: (wallTool ? (brush * 1.6 / 160) : (brush * 2 / map.fog_cols)) * nat.w }} />}
          {nat && ordered.map(t => {
            // mai più piccolo di ~28 px sullo schermo, anche a mappa rimpicciolita
            const d = Math.max(short * BASE, 28 / view.s) * t.size
            const movable = canMove(t)
            const me = mine?.id === t.id
            // i PNG nella nebbia i giocatori non li vedono
            const hidden = !isGm && fogOn && !t.character_id && (!fogRevealed(bits.current, map.fog_cols, map.fog_rows, t.x, t.y) || (map.fog_auto > 0 && map.dim_explored !== false && !seen(t)))
            return (
              <div key={t.id} data-token={t.id} className={`map-token ${movable ? 'movable' : ''} ${me ? 'mine' : ''} ${hidden ? 'fogged' : ''} ${dragging.current?.id === t.id ? 'drag' : ''}`}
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
      {isGm && <TokenSheet token={editing} pcs={tokens.filter(t => t.character_id)} onClose={() => setEditing(null)} onError={onError} onSaved={() => be.listTokens(map.id).then(setTokens).catch(() => {})} />}
      {isGm && <NpcSheet open={npc} onClose={() => setNpc(false)} onPlace={(label, color, size) => setPlacing({ kind: 'npc', label, color, size })} />}
      {isGm && (
        <Sheet open={pcPick} onClose={() => setPcPick(false)} title="Metti un personaggio">
          <p className="hint">Scegli chi mettere, poi tocca la mappa nel punto giusto. Da lì il giocatore lo muove da solo.</p>
          <div className="map-pc-list">
            {characters.filter(c => !tokens.some(t => t.character_id === c.id)).map(c => (
              <button key={c.id} className="btn btn-ghost" onClick={() => { setPcPick(false); setPlacing({ kind: 'pc', c }) }}>{c.name}</button>
            ))}
          </div>
          <button className="btn btn-ghost small" onClick={() => { setPcPick(false); addParty() }}>Mettili tutti al centro</button>
        </Sheet>
      )}
    </>
  )
}

function TokenSheet({ token, pcs, onClose, onError, onSaved }: { token: MapToken | null; pcs: MapToken[]; onClose: () => void; onError: (e: unknown) => void; onSaved: () => void }) {
  const { be } = useApp()
  const [label, setLabel] = useState('')
  const [size, setSize] = useState(1)
  const [color, setColor] = useState(COLORS[0])
  useEffect(() => { if (token) { setLabel(token.label); setSize(token.size); setColor(token.color) } }, [token])
  if (!token) return null
  // la grandezza dei PG è una sola: cambiandone uno si adeguano tutti
  const save = async () => {
    try {
      await be.updateToken(token.id, { label: label.trim() || token.label, size, color })
      if (token.character_id) for (const t of pcs) if (t.id !== token.id && t.size !== size) await be.updateToken(t.id, { size })
      onSaved(); onClose()
    } catch (e) { onError(e) }
  }
  return (
    <Sheet open={!!token} onClose={onClose} title={token.label}>
      {!token.character_id && <label className="field"><span>Nome</span><input value={label} onChange={e => setLabel(e.target.value)} /></label>}
      <div className="field"><span>Grandezza</span><Stepper value={Math.round(size * 2)} min={1} max={8} onChange={n => setSize(n / 2)} /><small className="hint"> {size === 1 ? 'normale' : size < 1 ? 'piccolo' : `${size}×`}{token.character_id ? ', vale per tutti i PG' : ''}</small></div>
      <div className="field"><span>Colore</span>
        <div className="map-colors">{COLORS.map(c => <button key={c} type="button" aria-label={c} aria-pressed={color === c} className={color === c ? 'sel' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}</div>
      </div>
      <div className="btn-row">
        <button className="btn btn-primary small" onClick={save}>Salva</button>
        <button className="btn btn-ghost small danger-text" onClick={() => be.deleteToken(token.id).then(() => { onSaved(); onClose() }).catch(onError)}>Togli dalla mappa</button>
      </div>
    </Sheet>
  )
}

function NpcSheet({ open, onClose, onPlace }: { open: boolean; onClose: () => void; onPlace: (label: string, color: string, size: number) => void }) {
  const [label, setLabel] = useState('')
  const [color, setColor] = useState('#DE5C44')
  const [size, setSize] = useState(1)
  const add = () => {
    if (!label.trim()) return
    onPlace(label.trim(), color, size); setLabel(''); onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Aggiungi un PNG">
      <label className="field"><span>Nome</span><input value={label} onChange={e => setLabel(e.target.value)} placeholder="Goblin, Capitano Vex, Drago…" onKeyDown={e => e.key === 'Enter' && add()} /></label>
      <div className="field"><span>Grandezza</span><Stepper value={Math.round(size * 2)} min={1} max={8} onChange={n => setSize(n / 2)} /></div>
      <div className="field"><span>Colore</span>
        <div className="map-colors">{COLORS.map(c => <button key={c} type="button" aria-label={c} aria-pressed={color === c} className={color === c ? 'sel' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}</div>
      </div>
      <p className="hint">Poi tocca la mappa nel punto dove metterlo.</p>
      <button className="btn btn-primary" disabled={!label.trim()} onClick={add}>Scegli il punto</button>
    </Sheet>
  )
}

/** I muri in rosso, visibili solo al master mentre li sistema. */
function WallsOverlay({ walls, ver, w, h, rooms, fogCols, fogRows }: { walls: Walls | null; ver: number; w: number; h: number; rooms: Uint8Array | null; fogCols: number; fogRows: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    if (!walls) { c.width = 1; c.height = 1; return }
    c.width = walls.cols; c.height = walls.rows
    const ctx = c.getContext('2d')!
    const img = ctx.createImageData(walls.cols, walls.rows)
    const HUES = [[255, 214, 120], [120, 200, 255], [160, 240, 150], [240, 150, 230], [255, 170, 110], [170, 160, 255]]
    for (let k = 0; k < walls.cols * walls.rows; k++) {
      if ((walls.b[k >> 3] >> (k & 7)) & 1) { img.data[k * 4] = 240; img.data[k * 4 + 1] = 70; img.data[k * 4 + 2] = 60; img.data[k * 4 + 3] = 170 }
      else if (rooms) {
        const fi = Math.min(fogCols - 1, Math.floor(((k % walls.cols) + 0.5) / walls.cols * fogCols)), fj = Math.min(fogRows - 1, Math.floor((Math.floor(k / walls.cols) + 0.5) / walls.rows * fogRows))
        const id = rooms[fj * fogCols + fi]
        if (!id) continue
        const c = HUES[(id - 1) % HUES.length]; img.data[k * 4] = c[0]; img.data[k * 4 + 1] = c[1]; img.data[k * 4 + 2] = c[2]; img.data[k * 4 + 3] = 110 }
    }
    ctx.putImageData(img, 0, 0)
  }, [walls, ver, rooms])
  return <canvas ref={ref} className="map-walls" style={{ width: w, height: h }} aria-hidden="true" />
}

/** Codice per aprire la mappa su un monitor o una TV, senza accesso. */
function ScreenSheet({ open, onClose, campaignId }: { open: boolean; onClose: () => void; campaignId: string }) {
  const { be } = useApp()
  const [code, setCode] = useState<string | null>(null)
  const act = useAsync()
  const toast = useToast()
  useEffect(() => { if (open && !code) act.run(() => be.screenCode(campaignId)).then(c => c && setCode(c)) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const base = location.origin + location.pathname
  const url = `${base}#/schermo`
  return (
    <Sheet open={open} onClose={onClose} title="Schermo esterno">
      <p className="hint">Metti la mappa su un monitor o una TV che tutti vedono. Sul computer collegato apri questo indirizzo e inserisci il codice: vedrà la mappa in tavola a tutto schermo, come i giocatori, aggiornata in tempo reale. Non serve fare l’accesso.</p>
      <p className="screen-url">{url.replace(/^https?:\/\//, '')}</p>
      <div className="screen-code" aria-live="polite">{code ?? '······'}</div>
      <ErrorLine error={act.error} />
      <div className="btn-row">
        {code && <a className="btn btn-primary small" href={`${url}/${code}`} target="_blank" rel="noopener">Apri qui</a>}
        {code && <button className="btn btn-ghost small" onClick={() => navigator.clipboard?.writeText(`${url}/${code}`).then(() => toast({ text: 'Indirizzo copiato' })).catch(() => {})}>Copia il link</button>}
        <button className="btn btn-ghost small" disabled={act.busy} onClick={() => act.run(() => be.screenCode(campaignId, true)).then(c => { if (c) { setCode(c); toast({ text: 'Nuovo codice: il vecchio non funziona più' }) } })}>Nuovo codice</button>
      </div>
    </Sheet>
  )
}
