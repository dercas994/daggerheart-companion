import { useEffect, useState, type FormEvent } from 'react'
import { KbEmblem } from '../components/kob/KbEmblem'
import { useApp } from '../App'
import type { CampaignWithRole, Character } from '../lib/types'
import { Avatar, accentVars } from '../components/Portrait'
import { className } from '../data'
import { go } from '../lib/router'
import { ErrorLine, Sheet, Spinner, useAsync } from '../components/ui'
import { TopBar } from '../components/TopBar'
import { AppDownload } from '../components/AppDownload'
import { CampaignCrest } from '../components/CampaignCrest'
import { WsEmblem } from '../components/ws/WsEmblem'
import { DhEmblem } from '../components/DhEmblem'
import { whenShort } from '../components/Bell'
import { TtEmblem } from '../components/totem/TtEmblem'
import { rememberGame } from '../lib/game'
import type { WsGame } from '../lib/wildsea'

const SOLO_MAX = 5

export function HomePage({ game = 'daggerheart' }: { game?: WsGame }) {
  const isWs = game === 'wildsea'
  const isTt = game === 'totem'
  const isKb = game === 'kob'
  const TITLE = { daggerheart: 'Daggerheart', wildsea: 'The Wildsea', totem: 'Totem', kob: 'Kids on Brooms' }[game]
  const { be, user } = useApp()
  const [list, setList] = useState<CampaignWithRole[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [oneshot, setOneshot] = useState(false)
  const canOneshot = game === 'daggerheart' || game === 'wildsea'
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [code, setCode] = useState('')
  const create = useAsync()
  const join = useAsync()
  const load = useAsync()
  // prossime sessioni confermate, da mostrare sulle schede delle campagne
  const [next, setNext] = useState<Record<string, string>>({})
  useEffect(() => { be.listUpcomingSessions().then(xs => { const m: Record<string, string> = {}; for (const x of xs) m[x.campaign_id] ??= x.starts_at; setNext(m) }).catch(() => {}) }, [be])

  useEffect(() => {
    load.run(() => be.listMyCampaigns()).then(x => {
      if (!x) return
      x.forEach(c => rememberGame(c.id, c.game))
      setList(x.filter(c => (c.game ?? 'daggerheart') === game))
    })
  }, [be, game])

  async function doCreate(e: FormEvent) {
    e.preventDefault()
    const c = await create.run(() => be.createCampaign(name.trim(), desc.trim(), game, canOneshot && oneshot))
    if (c) { rememberGame(c.id, game); go(`/c/${c.id}`) }
  }
  async function doJoin(e: FormEvent) {
    e.preventDefault()
    const c = await join.run(() => be.joinCampaign(code))
    if (c) rememberGame(c.id, c.game)
    if (c) go(`/c/${c.id}`)
  }

  const solo = list?.find(c => c.solo)
  const asGm = list?.filter(c => c.role === 'gm' && !c.solo && !c.archived_at) ?? []
  const asPlayer = list?.filter(c => c.role === 'player' && !c.solo && !c.archived_at) ?? []
  const archived = list?.filter(c => !c.solo && c.archived_at).sort((a, b) => (b.archived_at ?? '').localeCompare(a.archived_at ?? '')) ?? []

  return (
    <>
      <TopBar title={TITLE} back="#/" logout game={game} />
      <main className={`page home ${isWs ? 'ws-home' : ''} ${isTt ? 'tt-home' : ''} ${isKb ? 'kb-home' : ''}`}>
        <section className="home-hero">
          {isKb ? <div className="ws-home-mark kb-home-mark" aria-hidden="true"><KbEmblem size={150} /></div> : isTt ? <div className="ws-home-mark tt-home-mark" aria-hidden="true"><TtEmblem size={150} /></div> : isWs ? <div className="ws-home-mark" aria-hidden="true"><WsEmblem size={150} /></div> : (
          <div className="home-dice" aria-hidden="true">
            <div className="vortex"><DhEmblem size={150} /></div>
            <div className="orbit o-hope"><D12 className="hd12 hope" /></div>
            <div className="orbit o-fear"><D12 className="hd12 fear" /></div>
          </div>)}
          <h1 className="home-hello">Ciao, {user.display_name}</h1>
          <p className="home-sub">{isKb ? 'Le lezioni sono finite, il coprifuoco no. Chi esce stanotte?' : isTt ? 'Qualcosa vi aspetta oltre la soglia. Stasera chi entra?' : isWs ? 'Le chiome frusciano. Scegli con quale ciurma salpare.' : 'Il tavolo è pronto. Scegli dove giocare stasera.'}</p>
          <form onSubmit={doJoin} className="home-join">
            <label htmlFor="invite" className="home-join-label">{isTt ? 'Entra nella serata con il codice dello Spirito' : isWs ? 'Sali a bordo con il codice della Lucciola' : 'Entra in una campagna con il codice del master'}</label>
            <div className="home-join-row">
              <input id="invite" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="K7Q-2XM" maxLength={7}
                autoCapitalize="characters" spellCheck={false} className="code-input" />
              <button className="btn btn-primary" disabled={join.busy || code.replace('-', '').length < 6}>Entra</button>
            </div>
            <ErrorLine error={join.error} />
          </form>
        </section>

        {load.busy && !list && <Spinner />}
        <ErrorLine error={load.error} />

        {list && (
          <>
            <section className="home-sec">
              <h2>{isTt ? 'Le serate in cui sei lo Spirito' : isWs ? 'Le tue campagne da Lucciola' : 'Le tue campagne da master'}</h2>
              <ul className="camp-grid">
                {asGm.map((c, i) => <CampaignCard key={c.id} c={c} i={i} ws={isWs || isTt || isKb} next={next[c.id]} />)}
                <li style={{ ['--i' as string]: asGm.length }}>
                  <button type="button" className="camp-card add" onClick={() => { setOneshot(false); setCreating(true) }}>
                    <svg className="camp-shield add" viewBox="0 0 40 46" aria-hidden="true">
                      <path d="M3 3h34v18c0 12-8 19-17 23C11 40 3 33 3 21z" />
                      <text x="20" y="22" dominantBaseline="central" textAnchor="middle">+</text>
                    </svg>
                    <span className="camp-body">
                      <span className="camp-name">{isTt ? 'Nuova serata' : 'Nuova campagna'}</span>
                      <span className="camp-desc">Poi condividi il codice invito con i giocatori.</span>
                    </span>
                  </button>
                </li>
                {canOneshot && (
                  <li style={{ ['--i' as string]: asGm.length + 1 }}>
                    <button type="button" className="camp-card add oneshot" onClick={() => { setOneshot(true); setCreating(true) }}>
                      <svg className="camp-shield add" viewBox="0 0 40 46" aria-hidden="true">
                        <path d="M3 3h34v18c0 12-8 19-17 23C11 40 3 33 3 21z" />
                        <text x="20" y="22" dominantBaseline="central" textAnchor="middle">1</text>
                      </svg>
                      <span className="camp-body">
                        <span className="camp-name">Nuova oneshot</span>
                        <span className="camp-desc">Prepari tu i personaggi e li assegni ai giocatori quando entrano.</span>
                      </span>
                    </button>
                  </li>
                )}
              </ul>
            </section>

            <section className="home-sec">
              <h2>{isTt ? 'Serate in cui sei un Cercatore' : 'Campagne in cui giochi'}</h2>
              {asPlayer.length === 0
                ? <p className="empty">Ancora nessuna: chiedi il codice {isTt ? 'allo Spirito' : isWs ? 'alla Lucciola' : 'al tuo master'} e inseriscilo qui sopra.</p>
                : <ul className="camp-grid">{asPlayer.map((c, i) => <CampaignCard key={c.id} c={c} i={i + asGm.length + 1} ws={isWs || isTt || isKb} next={next[c.id]} />)}</ul>}
            </section>

            {!isTt && !isKb && <SoloSheets soloId={solo?.id} game={game} />}

            {archived.length > 0 && (
              <details className="home-sec home-archive">
                <summary><h2>Archivio <small>{archived.length}</small></h2></summary>
                <ul className="camp-grid archived">{archived.map((c, i) => <CampaignCard key={c.id} c={c} i={i} ws={isWs || isTt || isKb} />)}</ul>
              </details>
            )}
          </>
        )}
        <footer className="home-foot"><AppDownload compact /></footer>
      </main>

      <Sheet open={creating} onClose={() => setCreating(false)} title={isTt ? 'Nuova serata' : oneshot ? 'Nuova oneshot' : 'Nuova campagna'}>
        <form onSubmit={doCreate}>
          <label className="field"><span>Nome</span>
            <input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder={isKb ? 'Notte al Collegio di Pietracorvo' : isTt ? 'Il motel sulle Rocciose' : isWs ? 'La Rotta dell’Ambra' : 'Le Ceneri di Haven'} autoFocus />
          </label>
          <label className="field"><span>Premessa (facoltativa)</span>
            <textarea rows={3} value={desc} onChange={e => setDesc(e.target.value)} placeholder="Due righe sul tono e sull’ambientazione" />
          </label>
          <ErrorLine error={create.error} />
          <button className="btn btn-primary" disabled={create.busy || !name.trim()}>{isTt ? 'Crea la serata' : oneshot ? 'Crea la oneshot' : 'Crea campagna'}</button>
        </form>
      </Sheet>
    </>
  )
}

/** Paura del master come fila di 12 gemme viola. */
function FearPips({ n }: { n: number }) {
  return (
    <span className="camp-fear" title={`Paura ${n} su 12`} aria-label={`Paura ${n} su 12`}>
      {Array.from({ length: 12 }, (_, i) => <i key={i} className={i < n ? 'on' : ''} style={{ ['--p' as string]: i }} />)}
    </span>
  )
}

function CampaignCard({ c, i, ws, next }: { c: CampaignWithRole; i: number; ws?: boolean; next?: string }) {
  return (
    <li style={{ ['--i' as string]: i }}>
      <a className={`camp-card ${c.role}`} href={`#/c/${c.id}`}>
        <CampaignCrest name={c.name} logo={c.logo_url} />
        <span className="camp-body">
          <span className="camp-name">{c.name}</span>
          {c.description && <span className="camp-desc">{c.description}</span>}
          {c.oneshot && <span className="camp-tag">Oneshot</span>}
          {!ws && <FearPips n={c.fear} />}
          {next && <span className="camp-next">Si gioca {whenShort(next)}</span>}
        </span>
      </a>
    </li>
  )
}

/** Schede fuori da ogni campagna: per un evento dal vivo o per provare un personaggio. */
function SoloSheets({ soloId, game }: { soloId?: string; game: WsGame }) {
  const { be } = useApp()
  const [chars, setChars] = useState<Character[] | null>(soloId ? null : [])
  const open = useAsync()
  useEffect(() => { if (soloId) be.listCharacters(soloId).then(setChars).catch(() => setChars([])) }, [be, soloId])
  const n = chars?.length ?? 0
  async function create() {
    const c = await open.run(() => be.soloCampaign(game))
    if (c) { rememberGame(c.id, game); go(`/c/${c.id}/nuovo`) }
  }
  return (
    <section className="home-sec">
      <h2>Schede personali <small>{chars ? `${n} di ${SOLO_MAX}` : ''}</small></h2>
      <p className="home-note">{game === 'wildsea' ? 'Per un evento dal vivo o per provare un personaggio fuori dalle tue ciurme.' : 'Per un evento dal vivo o per giocare fuori dalle tue campagne: non toccano la Paura né nessuna campagna.'}</p>
      <ErrorLine error={open.error} />
      <div className="slots">
        {chars?.map((c, i) => (
          <a key={c.id} className={`slot filled ${c.data.portrait_url ? 'cover' : ''}`} href={`#/pg/${c.id}`}
            style={{ ['--i' as string]: i, ...accentVars(c.data), ...(c.data.portrait_url ? { ['--cover' as string]: `url("${c.data.portrait_url}")` } : {}) }}>
            {!c.data.portrait_url && <Avatar name={c.name} accent={c.data.accent} accent2={c.data.accent2} size={52} level={c.level} />}
            <b>{c.name}</b>
            <small>{game === 'wildsea' ? ((c.data as { ruolo?: string }).ruolo || 'Navigaselva') : `${className(c.data.class_id)}, liv. ${c.level}`}</small>
          </a>
        ))}
        {chars && n < SOLO_MAX && (
          <button type="button" className="slot add" onClick={create} disabled={open.busy} style={{ ['--i' as string]: n }}>
            <span className="slot-plus" aria-hidden="true">+</span>
            <b>Nuova scheda</b>
          </button>
        )}
        {chars && Array.from({ length: Math.max(0, SOLO_MAX - n - 1) }, (_, i) => <span key={i} className="slot vacant" aria-hidden="true" style={{ ['--i' as string]: n + 1 + i }} />)}
      </div>
      {n >= SOLO_MAX && <p className="home-note">Hai riempito tutti gli spazi: elimina una scheda per crearne un’altra.</p>}
    </section>
  )
}

/** Dodecaedro visto di faccia: pentagono centrale, cinque facce intorno, contorno a dieci lati. */
function D12({ className }: { className: string }) {
  const pt = (r: number, i: number, n: number, off = -90) => {
    const a = ((off + (360 / n) * i) * Math.PI) / 180
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]
  }
  const outer = Array.from({ length: 10 }, (_, i) => pt(47, i, 10))
  const inner = Array.from({ length: 5 }, (_, i) => pt(24, i, 5))
  const poly = (ps: number[][]) => ps.map(p => p.join(',')).join(' ')
  return (
    <svg className={className} viewBox="0 0 100 100">
      <polygon className="d12-body" points={poly(outer)} />
      {inner.map((p, i) => <line key={i} x1={p[0]} y1={p[1]} x2={outer[i * 2][0]} y2={outer[i * 2][1]} />)}
      <polygon className="d12-face" points={poly(inner)} />
      <text x="50" y="50" dominantBaseline="central" textAnchor="middle">12</text>
    </svg>
  )
}

