import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../App'
import type { CampaignWithRole, Character } from '../lib/types'
import { Avatar, accentVars } from '../components/Portrait'
import { className } from '../data'
import { go } from '../lib/router'
import { ErrorLine, Sheet, Spinner, useAsync } from '../components/ui'
import { TopBar } from '../components/TopBar'
import { AppDownload } from '../components/AppDownload'
import { AccountSheet } from '../components/Account'

const SOLO_MAX = 5

export function HomePage() {
  const { be, user } = useApp()
  const [list, setList] = useState<CampaignWithRole[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [account, setAccount] = useState(false)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [code, setCode] = useState('')
  const create = useAsync()
  const join = useAsync()
  const load = useAsync()

  useEffect(() => { load.run(() => be.listMyCampaigns()).then(x => x && setList(x)) }, [be])

  async function doCreate(e: FormEvent) {
    e.preventDefault()
    const c = await create.run(() => be.createCampaign(name.trim(), desc.trim()))
    if (c) go(`/c/${c.id}`)
  }
  async function doJoin(e: FormEvent) {
    e.preventDefault()
    const c = await join.run(() => be.joinCampaign(code))
    if (c) go(`/c/${c.id}`)
  }

  const solo = list?.find(c => c.solo)
  const asGm = list?.filter(c => c.role === 'gm' && !c.solo) ?? []
  const asPlayer = list?.filter(c => c.role === 'player' && !c.solo) ?? []

  return (
    <>
      <TopBar title="Daggerheart Companion" />
      <main className="page home">
        <section className="home-hero">
          <div className="home-dice" aria-hidden="true">
            <img className="vortex" src="./vortex.svg" alt="" />
            <div className="orbit o-hope"><D12 className="hd12 hope" /></div>
            <div className="orbit o-fear"><D12 className="hd12 fear" /></div>
          </div>
          <h1 className="home-hello">Ciao, {user.display_name}</h1>
          <p className="home-sub">Il tavolo è pronto. Scegli dove giocare stasera.</p>
          <form onSubmit={doJoin} className="home-join">
            <label htmlFor="invite" className="home-join-label">Entra in una campagna con il codice del master</label>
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
              <h2>Le tue campagne da master</h2>
              <ul className="camp-grid">
                {asGm.map((c, i) => <CampaignCard key={c.id} c={c} i={i} />)}
                <li style={{ ['--i' as string]: asGm.length }}>
                  <button type="button" className="camp-card add" onClick={() => setCreating(true)}>
                    <svg className="camp-shield add" viewBox="0 0 40 46" aria-hidden="true">
                      <path d="M3 3h34v18c0 12-8 19-17 23C11 40 3 33 3 21z" />
                      <text x="20" y="22" dominantBaseline="central" textAnchor="middle">+</text>
                    </svg>
                    <span className="camp-body">
                      <span className="camp-name">Nuova campagna</span>
                      <span className="camp-desc">Poi condividi il codice invito con i giocatori.</span>
                    </span>
                  </button>
                </li>
              </ul>
            </section>

            <section className="home-sec">
              <h2>Campagne in cui giochi</h2>
              {asPlayer.length === 0
                ? <p className="empty">Ancora nessuna: chiedi il codice al tuo master e inseriscilo qui sopra.</p>
                : <ul className="camp-grid">{asPlayer.map((c, i) => <CampaignCard key={c.id} c={c} i={i + asGm.length + 1} />)}</ul>}
            </section>

            <SoloSheets soloId={solo?.id} />
          </>
        )}
        <footer className="home-foot"><AppDownload compact /><button className="btn btn-ghost" onClick={() => setAccount(true)}>Il tuo account</button></footer>
      </main>

      <AccountSheet open={account} onClose={() => setAccount(false)} />
      <Sheet open={creating} onClose={() => setCreating(false)} title="Nuova campagna">
        <form onSubmit={doCreate}>
          <label className="field"><span>Nome</span>
            <input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Le Ceneri di Haven" autoFocus />
          </label>
          <label className="field"><span>Premessa (facoltativa)</span>
            <textarea rows={3} value={desc} onChange={e => setDesc(e.target.value)} placeholder="Due righe sul tono e sull’ambientazione" />
          </label>
          <ErrorLine error={create.error} />
          <button className="btn btn-primary" disabled={create.busy || !name.trim()}>Crea campagna</button>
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

function CampaignCard({ c, i }: { c: CampaignWithRole; i: number }) {
  return (
    <li style={{ ['--i' as string]: i }}>
      <a className={`camp-card ${c.role}`} href={`#/c/${c.id}`}>
        <Shield name={c.name} />
        <span className="camp-body">
          <span className="camp-name">{c.name}</span>
          {c.description && <span className="camp-desc">{c.description}</span>}
          <FearPips n={c.fear} />
        </span>
      </a>
    </li>
  )
}

/** Schede fuori da ogni campagna: per un evento dal vivo o per provare un personaggio. */
function SoloSheets({ soloId }: { soloId?: string }) {
  const { be } = useApp()
  const [chars, setChars] = useState<Character[] | null>(soloId ? null : [])
  const open = useAsync()
  useEffect(() => { if (soloId) be.listCharacters(soloId).then(setChars).catch(() => setChars([])) }, [be, soloId])
  const n = chars?.length ?? 0
  async function create() {
    const c = await open.run(() => be.soloCampaign())
    if (c) go(`/c/${c.id}/nuovo`)
  }
  return (
    <section className="home-sec">
      <h2>Schede personali <small>{chars ? `${n} di ${SOLO_MAX}` : ''}</small></h2>
      <p className="home-note">Per un evento dal vivo o per giocare fuori dalle tue campagne: non toccano la Paura né nessuna campagna.</p>
      <ErrorLine error={open.error} />
      <div className="slots">
        {chars?.map((c, i) => (
          <a key={c.id} className={`slot filled ${c.data.portrait_url ? 'cover' : ''}`} href={`#/pg/${c.id}`}
            style={{ ['--i' as string]: i, ...accentVars(c.data), ...(c.data.portrait_url ? { ['--cover' as string]: `url("${c.data.portrait_url}")` } : {}) }}>
            {!c.data.portrait_url && <Avatar name={c.name} accent={c.data.accent} accent2={c.data.accent2} size={52} />}
            <b>{c.name}</b>
            <small>{className(c.data.class_id)}, liv. {c.level}</small>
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

/** Stemma della campagna: scudo partito con due colori ricavati dal nome, e l'iniziale. */
const HERALDRY = ['#8E2F3A', '#2F4E8E', '#2F6B4A', '#6B3F8E', '#8E6A2F', '#2F6E78', '#7A2F62', '#4A4A6B']
function Shield({ name }: { name: string }) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const a = HERALDRY[h % HERALDRY.length]
  let b = HERALDRY[(h >>> 5) % HERALDRY.length]
  if (b === a) b = HERALDRY[(h + 3) % HERALDRY.length]
  const kind = (h >>> 9) % 3 // partito, troncato, inquartato
  return (
    <svg className="camp-shield" viewBox="0 0 40 46" aria-hidden="true">
      <defs><clipPath id={`sh${h}`}><path d="M3 3h34v18c0 12-8 19-17 23C11 40 3 33 3 21z" /></clipPath></defs>
      <g clipPath={`url(#sh${h})`}>
        <rect width="40" height="46" fill={a} />
        {kind === 0 && <rect x="20" width="20" height="46" fill={b} />}
        {kind === 1 && <rect y="21" width="40" height="25" fill={b} />}
        {kind === 2 && <><rect x="20" width="20" height="21" fill={b} /><rect y="21" width="20" height="25" fill={b} /></>}
      </g>
      <path className="camp-shield-rim" d="M3 3h34v18c0 12-8 19-17 23C11 40 3 33 3 21z" />
      <text x="20" y="23" dominantBaseline="central" textAnchor="middle">{name.trim().charAt(0).toUpperCase()}</text>
    </svg>
  )
}
