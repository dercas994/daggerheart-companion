import { OPTIONAL_TABS } from '../lib/router'
import { CAMPAIGN_THEMES, useCampaignTheme } from '../lib/campaignTheme'
import { TabsNav } from '../components/TabsNav'
import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { useCampaignLive } from '../lib/live'
import { go } from '../lib/router'
import { ErrorLine, Sheet, Spinner, useAsync, useToast } from '../components/ui'
import { TopBar } from '../components/TopBar'
import { FearTrack, ownerName, PartyCard, RollLog, UndoRollSheet } from '../components/Party'
import { DiceOverlay, outcomeText, rollTone } from '../components/Dice'
import { Avatar, accentVars } from '../components/Portrait'
import type { Roll } from '../lib/types'
import type { CampaignTab } from '../lib/router'
import { useLiveList } from '../lib/liveList'
import { Chronicle } from '../components/Chronicle'
import { MapTab } from '../components/MapTab'
import { Gallery } from '../components/Gallery'
import { MiniPlayer, Music, usePlayer } from '../components/Music'
import { DiceSheet } from '../components/DiceSheet'
import { FearAura, HopeAura, FearAmbience } from '../components/FearAura'
import { TagTeamFlow } from '../components/TagTeam'
import { Countdowns } from '../components/Countdowns'
import { EncounterTab } from '../components/Encounter'
import { CompendiumTab } from '../components/Compendium'
import { CampaignCrest } from '../components/CampaignCrest'
import { prepareImage } from '../lib/image'
import type { Campaign } from '../lib/types'
import { GmNotes, PinnedNotes } from '../components/GmNotes'
import { HandoutInbox, HandoutsTab } from '../components/Handouts'
import { NextSession } from '../components/NextSession'
import { SpotlightBar, useSpotlight } from '../components/Spotlight'
import { PlayerNotes, SharedPlayerNotes } from '../components/PlayerNotes'
import { ReadyEncounters } from '../components/EncounterExtras'
import { ArchivedBanner, BringCharacter, LeaveCampaign } from '../components/CampaignLife'
import { OneshotCast } from '../components/Oneshot'
import { FoesBoard } from '../components/Foes'


const TAB_LABEL: Partial<Record<CampaignTab, string>> = { tavolo: 'Tavolo', mappa: 'Mappa', scontro: 'Scontro', homebrew: 'Homebrew', appunti: 'Appunti', materiali: 'Materiali', storia: 'Storia', galleria: 'Galleria', musica: 'Musica', calendario: 'Calendario' }
const GM_TABS: CampaignTab[] = ['scontro', 'homebrew']

export function CampaignPage({ id, tab }: { id: string; tab: CampaignTab }) {
  const { be, user } = useApp()
  const toast = useToast()
  const [watching, setWatching] = useState<Roll | null>(null)
  const live = useCampaignLive(be, id, user.id, r => {
    toast({ text: outcomeText(r), tone: rollTone(r) })
    if (isGm) setWatching(r)
  })
  const { campaign, characters, members, rolls } = live
  const spot = useSpotlight(id)
  const isGm = campaign?.gm_id === user.id
  const [settings, setSettings] = useState(false)
  useCampaignTheme(campaign?.theme)
  // quando il Tiro Combinato si risolve parte la sua scena: chiudo i dadi dei singoli tiri
  useEffect(() => {
    if (live.tag?.status === 'resolved') setWatching(w => (w && w.group_id === live.tag!.id ? null : w))
  }, [live.tag?.status, live.tag?.id])
  const [undoing, setUndoing] = useState<Roll | null>(null)
  const [gmDice, setGmDice] = useState(false)
  const [ownRoll, setOwnRoll] = useState(false)
  const media = useLiveList(be, id, cid => be.listMedia(cid), 'onMedia')
  const player = usePlayer(media.items)

  if (live.loading) return <div className="center-screen"><Spinner /></div>
  if (!campaign) return <div className="center-screen"><ErrorLine error={live.error ?? 'Campagna non trovata.'} /><a href="#/dh">Torna alla home</a></div>
  // scheda spenta dal master: torno al tavolo
  if ((campaign.hidden_tabs ?? []).includes(tab)) { location.hash = `#/c/${id}`; return null }

  if (campaign.solo) { location.hash = '#/dh'; return null }
  const mine = characters.filter(c => c.owner_id === user.id)
  const others = characters.filter(c => c.owner_id !== user.id)
  const who = (oid: string) => campaign.oneshot && oid === campaign.gm_id ? 'Da assegnare' : ownerName(members, oid)

  return (
    <>
      <TopBar title={campaign.name} back="#/dh" right={isGm && <button className="btn btn-ghost small" onClick={() => setSettings(true)}>Gestisci</button>} />
      <TabsNav active={tab}>
        {(Object.keys(TAB_LABEL) as CampaignTab[]).filter(t => !(campaign.hidden_tabs ?? []).includes(t)).filter(t => !GM_TABS.includes(t) || isGm).map(t => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'sel' : ''}
            onClick={() => go(t === 'tavolo' ? `/c/${id}` : `/c/${id}/${t}`)}>{TAB_LABEL[t]}</button>
        ))}
      </TabsNav>
      <main className={`page tab-page ${isGm && tab === 'tavolo' ? 'gm-page' : ''} ${player.current ? 'with-player' : ''}`}>
        {tab === 'tavolo' && <ArchivedBanner at={campaign.archived_at} isGm={isGm} onRestore={() => live.patchCampaign({ archived_at: null })} />}
        {tab === 'calendario' && <NextSession campaignId={id} campaignName={campaign.name} isGm={isGm} members={members} />}
        {tab === 'scontro' && isGm && <EncounterTab campaignId={id} campaign={campaign} partySize={characters.length} patchCampaign={live.patchCampaign} characters={characters} patchCharacter={live.patchCharacter} />}
        {tab === 'homebrew' && isGm && <CompendiumTab campaignId={id} characters={characters} patchCharacter={live.patchCharacter} />}
        {tab === 'appunti' && (isGm
          ? <><GmNotes be={be} campaignId={id} /><SharedPlayerNotes be={be} campaignId={id} me={user.id} members={members} /></>
          : <PlayerNotes be={be} campaignId={id} me={user.id} members={members} />)}
        {tab === 'materiali' && <HandoutsTab campaignId={id} isGm={isGm} members={members} />}
        {tab === 'storia' && <Chronicle campaignId={id} isGm={isGm} members={members} />}
        {tab === 'mappa' && <MapTab campaignId={id} isGm={isGm} characters={characters} />}
        {tab === 'galleria' && <Gallery campaignId={id} media={media.items} reload={media.reload} isGm={isGm} />}
        {tab === 'musica' && <Music campaignId={id} media={media.items} reload={media.reload} isGm={isGm} p={player} />}
        {tab !== 'tavolo' && !(GM_TABS.includes(tab) && !isGm) ? null : isGm ? (
          <div className="gm-grid">
            <section className="panel fear-panel">
              <FearTrack big value={campaign.fear} onChange={n => live.patchCampaign({ fear: n }).catch(e => toast({ text: e.message, tone: 'error' }))} />
            </section>
            <SpotlightBar campaignId={id} characters={characters} gmId={campaign.gm_id} isGm state={spot} />
            <div className="panel cd-panel"><Countdowns campaignId={id} isGm /></div>
            <div className="gn-pin-area"><PinnedNotes be={be} campaignId={id} href={`#/c/${id}/appunti`} /></div>
            <ReadyEncounters campaignId={id} />
            <FoesBoard campaignId={id} gm />
            <section className="gm-party">
              <h2>Il gruppo</h2>
              {characters.length === 0 && <p className="empty">Nessun personaggio ancora. Quando i giocatori entrano con il codice e creano la scheda, compaiono qui.</p>}
              <div className={`party-grid ${characters.some(c => c.id === spot[0].id) ? 'has-spot' : ''}`}>
                {characters.map(c => (
                  <PartyCard key={c.id} c={c} owner={who(c.owner_id)} editable spotlit={spot[0].id === c.id}
                    onPatch={p => live.patchCharacter(c.id, p).catch(e => toast({ text: e.message, tone: 'error' }))} />
                ))}
              </div>
              {!campaign.oneshot && <button className="btn btn-ghost" onClick={() => go(`/c/${id}/nuovo`)}>Crea un PNG alleato</button>}
            </section>
            {campaign.oneshot && <OneshotCast campaignId={id} gmId={campaign.gm_id} characters={characters} members={members} look={c => c.data} />}
            <section className="gm-log">
              <div className="section-head">
                <h2>Tiri della sessione</h2>
                <button className="btn btn-ghost small" onClick={() => setGmDice(true)}>Tira i dadi</button>
              </div>
              <RollLog rolls={rolls} limit={20} onUndo={setUndoing} />
            </section>
          </div>
        ) : (
          <>
            {campaign.description && <p className="premise">{campaign.description}</p>}
            <section>
              <h2>I tuoi personaggi</h2>
              {mine.length === 0 && <p className="empty">{campaign.oneshot ? 'Il master può assegnarti uno dei personaggi che ha preparato. Se preferisci, puoi anche crearne uno o portare una tua scheda.' : 'Non hai ancora un personaggio in questa campagna.'}</p>}
              <div className="mine-list">
                {mine.map(c => (
                  <a key={c.id} className={`mine-item ${spot[0].id === c.id ? 'spotlit' : ''}`} href={`#/pg/${c.id}`} style={accentVars(c.data)}>
                    <Avatar url={c.data.portrait_url} name={c.name} accent={c.data.accent} accent2={c.data.accent2} size={40} level={c.level} />
                    <span className="mine-name">{c.name}</span>
                    <span className="mine-go">Apri la scheda</span>
                  </a>
                ))}
              </div>
              {mine.length === 0 && !campaign.archived_at && (
                <div className="btn-row">
                  <button className="btn btn-primary" onClick={() => go(`/c/${id}/nuovo`)}>Crea un personaggio</button>
                  <BringCharacter campaignId={id} game="daggerheart" accent={c => c.data} />
                </div>
              )}
            </section>
            <section className="panel"><FearTrack value={campaign.fear} /></section>
            <FoesBoard campaignId={id} />
            <SpotlightBar campaignId={id} characters={characters} gmId={campaign.gm_id} isGm={false} state={spot} />
            <Countdowns campaignId={id} isGm={false} />
            <section>
              <h2>Compagni</h2>
              {others.length === 0 && <p className="empty">Gli altri personaggi del gruppo compariranno qui.</p>}
              <div className={`party-grid ${others.some(c => c.id === spot[0].id) ? 'has-spot' : ''}`}>{others.map(c => <PartyCard key={c.id} c={c} owner={who(c.owner_id)} spotlit={spot[0].id === c.id} />)}</div>
            </section>
            <section>
              <h2>Ultimi tiri</h2>
              <RollLog rolls={rolls} />
            </section>
            <LeaveCampaign campaignId={id} name={campaign.name} home="/dh" />
          </>
        )}
      </main>

      {!isGm && tab !== 'materiali' && <HandoutInbox campaignId={id} members={members} onOpenAll={() => go(`/c/${id}/materiali`)} />}
      <FearAmbience fear={campaign.fear} />
      <FearAura fear={campaign.fear} enabled />
      <HopeAura hope={mine.length === 1 ? mine[0].hope : undefined} enabled={!isGm && mine.length === 1} name={mine[0]?.name} />
      <TagTeamFlow tag={live.tag} characters={characters} rolls={rolls} isGm={isGm} onRollAdded={live.addRoll} />
      {tab !== 'musica' && <MiniPlayer p={player} onOpen={() => go(`/c/${id}/musica`)} />}
      {isGm && <UndoRollSheet key={undoing?.id} roll={undoing} onClose={() => setUndoing(null)} onConfirm={async revert => {
        await be.undoRoll(undoing!.id, revert)
        live.removeRoll(undoing!.id)
        toast({ text: 'Tiro annullato' })
      }} />}
      {watching && <DiceOverlay roll={watching} ownRoll={ownRoll} onClose={() => { setWatching(null); setOwnRoll(false) }} />}
      {isGm && <DiceSheet open={gmDice} onClose={() => setGmDice(false)} character={null} preset={null} onRoll={async req => {
        setGmDice(false)
        try { const r = await be.rollDice(id, null, req); live.addRoll(r); setOwnRoll(true); setWatching(r) }
        catch (e) { toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) }
      }} />}
      {isGm && <CampaignSettings open={settings} onClose={() => setSettings(false)} campaignId={id}
        name={campaign.name} description={campaign.description} members={members} inviteCode={campaign.invite_code} game="daggerheart"
        logo={campaign.logo_url} theme={campaign.theme ?? ''} patchCampaign={live.patchCampaign} archived={campaign.archived_at}
        hiddenTabs={campaign.hidden_tabs ?? []} tabs={Object.keys(TAB_LABEL) as CampaignTab[]} />}
    </>
  )
}

export function InviteCode({ code, game }: { code: string; game?: string }) {
  const toast = useToast()
  async function share() {
    const text = `Entra nella mia ${game === 'totem' ? 'serata' : 'campagna'} di ${({ wildsea: 'The Wildsea', totem: 'Totem', kob: 'Kids on Brooms' } as Record<string, string>)[game ?? ''] ?? 'Daggerheart'} con il codice ${code}`
    try {
      if (navigator.share) await navigator.share({ text })
      else { await navigator.clipboard.writeText(code); toast({ text: 'Codice copiato' }) }
    } catch { /* condivisione annullata */ }
  }
  return (
    <div className="invite-row">
      <span className="invite-code">{code}</span>
      <button className="btn btn-ghost small" onClick={share}>Condividi</button>
    </div>
  )
}

export function CampaignSettings({ open, onClose, campaignId, name, description, members, logo, patchCampaign, home = '/dh', archived, theme, inviteCode, game, hiddenTabs = [], tabs = [] }: {
  hiddenTabs?: string[]; tabs?: CampaignTab[]
  theme?: string; archived?: string | null; home?: string; open: boolean; onClose: () => void; campaignId: string; name: string; description: string; members: Member[]
  inviteCode: string; game?: string
  logo?: string | null; patchCampaign: (p: Partial<Campaign>) => Promise<void>
}) {
  const { be } = useApp()
  const [n, setN] = useState(name)
  const [d, setD] = useState(description)
  const [confirm, setConfirm] = useState('')
  const save = useAsync()
  const toast = useToast()
  const [removing, setRemoving] = useState<Member | null>(null)
  const rm = useAsync()
  const players = members.filter(m => m.role === 'player')
  const who = game === 'totem' ? 'Cercatori' : game === 'wildsea' ? 'Ciurma' : 'Giocatori'
  async function removePlayer(m: Member) {
    const n = await rm.run(() => be.removeMember(campaignId, m.user_id))
    if (n === undefined) return
    setRemoving(null)
    toast({ text: `${m.display_name} non fa più parte della campagna` })
  }
  return (
    <Sheet open={open} onClose={onClose} title={game === 'totem' || game === 'kob' ? 'Gestisci la serata' : 'Gestisci campagna'}>
      <p className="field-title">Codice invito</p>
      <p className="hint">Condividilo con chi deve entrare: lo inserisce nella schermata iniziale.</p>
      <InviteCode code={inviteCode} game={game} />
      <p className="field-title">{who} ({players.length})</p>
      {players.length === 0 ? <p className="hint">Nessuno ancora.</p> : (
        <ul className="member-list">
          {players.map(m => (
            <li key={m.user_id}>
              {removing?.user_id === m.user_id ? (
                <div className="member-confirm">
                  <p>Togli <b>{m.display_name}</b>? I suoi personaggi restano a te come PNG{game === 'daggerheart' || game === 'wildsea' || !game ? ' e, se ha spazio, ne riceve una copia tra le sue schede personali' : ''}. Potrà rientrare solo con il codice invito.</p>
                  <ErrorLine error={rm.error} />
                  <div className="btn-row">
                    <button className="btn btn-danger small" disabled={rm.busy} onClick={() => removePlayer(m)}>{rm.busy ? 'Tolgo…' : 'Togli dalla campagna'}</button>
                    <button className="btn btn-ghost small" disabled={rm.busy} onClick={() => setRemoving(null)}>Annulla</button>
                  </div>
                </div>
              ) : (
                <>
                  <span className="member-name">{m.display_name}</span>
                  <button className="btn btn-ghost small" onClick={() => setRemoving(m)}>Togli</button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <hr />
      {tabs.some(t => OPTIONAL_TABS.some(o => o.id === t)) && <>
        <p className="field-title">Schede della campagna</p>
        <p className="hint">Accendi solo quelle che usate: le altre spariscono per tutti, ma quello che contengono resta salvato.</p>
        <div className="tab-toggles">
          {OPTIONAL_TABS.filter(o => tabs.includes(o.id)).map(o => {
            const on = !hiddenTabs.includes(o.id)
            return (
              <label key={o.id} className="check">
                <input type="checkbox" checked={on} onChange={() => patchCampaign({ hidden_tabs: on ? [...hiddenTabs, o.id] : hiddenTabs.filter(x => x !== o.id) }).catch(e => toast({ text: e.message, tone: 'error' }))} />
                <span><b>{o.label}</b> <small className="hint">{o.what}</small></span>
              </label>
            )
          })}
        </div>
        <hr />
      </>}
      <label className="field"><span>Nome</span><input value={n} onChange={e => setN(e.target.value)} /></label>
      <label className="field"><span>Premessa</span><textarea rows={3} value={d} onChange={e => setD(e.target.value)} /></label>
      <button className="btn btn-primary" disabled={save.busy} onClick={async () => { await save.run(() => be.updateCampaign(campaignId, { name: n.trim(), description: d.trim() })); onClose() }}>Salva</button>
      <LogoPicker campaignId={campaignId} name={n || name} logo={logo} patchCampaign={patchCampaign} />
      {theme !== undefined && <>
        <p className="field-title">Atmosfera</p>
        <p className="hint">Cambia sfondo e dettagli delle pagine di questa campagna, per tutti.</p>
        <div className="theme-pick">
          {CAMPAIGN_THEMES.map(t => (
            <button key={t.id} type="button" className={`theme-sw ct-${t.id || 'classica'} ${theme === t.id ? 'sel' : ''}`} aria-pressed={theme === t.id} onClick={() => patchCampaign({ theme: t.id })}>
              <span className="theme-prev" aria-hidden="true" /><b>{t.name}</b><small>{t.hint}</small>
            </button>
          ))}
        </div>
      </>}
      <hr />
      <p className="field-title">{archived ? 'Campagna archiviata' : 'Archivia'}</p>
      <p className="hint">{archived ? 'È fuori dalle campagne attive, ma tutti possono ancora consultarla.' : 'Finita la campagna o la one-shot, archiviala: resta consultabile da tutti, ma esce dalle campagne attive.'}</p>
      <button className="btn btn-ghost" onClick={async () => { await patchCampaign({ archived_at: archived ? null : new Date().toISOString() }); onClose() }}>{archived ? 'Riattiva' : 'Archivia'}</button>
      <hr />
      <p className="field-title">Elimina campagna</p>
      <p className="hint">Elimina anche tutte le schede e i tiri. Scrivi il nome della campagna per confermare.</p>
      <input value={confirm} onChange={e => setConfirm(e.target.value)} placeholder={name} />
      <ErrorLine error={save.error} />
      <button className="btn btn-danger" disabled={confirm !== name || save.busy}
        onClick={async () => { await save.run(() => be.deleteCampaign(campaignId)); go(home) }}>Elimina definitivamente</button>
    </Sheet>
  )
}

/** Logo della campagna: al posto dello stemma, un'immagine caricata dal master. */
function LogoPicker({ campaignId, name, logo, patchCampaign }: { campaignId: string; name: string; logo?: string | null; patchCampaign: (p: Partial<Campaign>) => Promise<void> }) {
  const { be } = useApp()
  const toast = useToast()
  const up = useAsync()
  async function choose(f?: File | null) {
    if (!f) return
    const url = await up.run(async () => {
      const blob = await prepareImage(f, 400, 0.9)
      return be.uploadMedia(campaignId, blob, `logo.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`)
    })
    if (url) { await patchCampaign({ logo_url: url }).catch(e => toast({ text: e.message, tone: 'error' })); toast({ text: 'Logo aggiornato' }) }
  }
  return (
    <>
      <p className="field-title">Logo della campagna</p>
      <div className="logo-pick">
        <CampaignCrest name={name} logo={logo} size="lg" />
        <div className="logo-actions">
          <label className={`btn btn-ghost small ${up.busy ? 'busy' : ''}`}>
            {up.busy ? 'Caricamento…' : logo ? 'Cambia logo' : 'Carica il tuo logo'}
            <input type="file" accept="image/*" hidden disabled={up.busy} onChange={e => { choose(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {logo && <button className="btn btn-ghost small" onClick={() => patchCampaign({ logo_url: null }).catch(e => toast({ text: e.message, tone: 'error' }))}>Torna allo stemma</button>}
          <p className="hint">Compare nella schermata principale di tutti i giocatori. Meglio un’immagine quadrata, anche con lo sfondo trasparente.</p>
        </div>
      </div>
      <ErrorLine error={up.error} />
    </>
  )
}
