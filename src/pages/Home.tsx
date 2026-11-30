import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../App'
import type { CampaignWithRole, Character } from '../lib/types'
import { Avatar, accentVars } from '../components/Portrait'
import { className } from '../data'
import { go } from '../lib/router'
import { ErrorLine, Sheet, Spinner, useAsync } from '../components/ui'
import { TopBar } from '../components/TopBar'
import { AppDownload } from '../components/AppDownload'

const SOLO_MAX = 5

export function HomePage() {
  const { be, user } = useApp()
  const [list, setList] = useState<CampaignWithRole[] | null>(null)
  const [creating, setCreating] = useState(false)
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
          <img className="home-mark" src="./icon.svg" alt="" aria-hidden="true" />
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
                {asGm.map(c => <CampaignCard key={c.id} c={c} />)}
                <li>
                  <button type="button" className="camp-card add" onClick={() => setCreating(true)}>
                    <span className="camp-sigil" aria-hidden="true">+</span>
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
                : <ul className="camp-grid">{asPlayer.map(c => <CampaignCard key={c.id} c={c} />)}</ul>}
            </section>

            <SoloSheets soloId={solo?.id} />
          </>
        )}
        <footer className="home-foot"><AppDownload compact /></footer>
      </main>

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
      {Array.from({ length: 12 }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}
    </span>
  )
}

function CampaignCard({ c }: { c: CampaignWithRole }) {
  return (
    <li>
      <a className={`camp-card ${c.role}`} href={`#/c/${c.id}`}>
        <span className="camp-sigil" aria-hidden="true">{c.name.trim().charAt(0).toUpperCase()}</span>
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
        {chars?.map(c => (
          <a key={c.id} className="slot filled" href={`#/pg/${c.id}`} style={accentVars(c.data)}>
            <Avatar url={c.data.portrait_url} name={c.name} accent={c.data.accent} accent2={c.data.accent2} size={52} />
            <b>{c.name}</b>
            <small>{className(c.data.class_id)}, liv. {c.level}</small>
          </a>
        ))}
        {chars && n < SOLO_MAX && (
          <button type="button" className="slot add" onClick={create} disabled={open.busy}>
            <span className="slot-plus" aria-hidden="true">+</span>
            <b>Nuova scheda</b>
          </button>
        )}
        {chars && Array.from({ length: Math.max(0, SOLO_MAX - n - 1) }, (_, i) => <span key={i} className="slot vacant" aria-hidden="true" />)}
      </div>
      {n >= SOLO_MAX && <p className="home-note">Hai riempito tutti gli spazi: elimina una scheda per crearne un’altra.</p>}
    </section>
  )
}
