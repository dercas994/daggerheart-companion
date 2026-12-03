import { useState } from 'react'
import { TabsNav } from '../components/TabsNav'
import { useApp } from '../App'
import { useCampaignLive } from '../lib/live'
import { go, type CampaignTab } from '../lib/router'
import { ErrorLine, Sheet, Spinner, useAsync, useToast } from '../components/ui'
import { TopBar } from '../components/TopBar'
import { Avatar, accentVars } from '../components/Portrait'
import { ownerName } from '../components/Party'
import { OneshotCast } from '../components/Oneshot'
import { useLiveList } from '../lib/liveList'
import { Chronicle } from '../components/Chronicle'
import { MapTab } from '../components/MapTab'
import { Gallery } from '../components/Gallery'
import { MiniPlayer, Music, usePlayer } from '../components/Music'
import { CampaignSettings } from './Campaign'
import type { Character, Roll } from '../lib/types'
import { marks, poolText, ws } from '../lib/wildsea'
import { WsDiceOverlay, WsRollLog } from '../components/ws/WsDice'
import { PoolRoller, type PoolRequest } from '../components/ws/PoolRoller'
import { ShipTab } from '../components/ws/Ship'
import { Track } from '../components/ws/Track'
import { LucciolaTab } from '../components/ws/Lucciola'
import { GmNotes, PinnedNotes } from '../components/GmNotes'
import { HandoutInbox, HandoutsTab } from '../components/Handouts'
import { NextSession } from '../components/NextSession'
import { PlayerNotes, SharedPlayerNotes } from '../components/PlayerNotes'
import { ArchivedBanner, BringCharacter, LeaveCampaign } from '../components/CampaignLife'


type WsTab = Extract<CampaignTab, 'tavolo' | 'mappa' | 'nave' | 'lucciola' | 'appunti' | 'materiali' | 'storia' | 'galleria' | 'musica' | 'calendario'>
const TAB_LABEL: Record<WsTab, string> = { tavolo: 'Tavolo', mappa: 'Mappa', nave: 'Nave', lucciola: 'Lucciola', appunti: 'Appunti', materiali: 'Materiali', storia: 'Storia', galleria: 'Galleria', musica: 'Musica', calendario: 'Calendario' }

export function WsCampaignPage({ id, tab: rawTab }: { id: string; tab: CampaignTab }) {
  const { be, user } = useApp()
  const toast = useToast()
  const tab: WsTab = rawTab in TAB_LABEL ? rawTab as WsTab : 'tavolo'
  const [watching, setWatching] = useState<Roll | null>(null)
  const live = useCampaignLive(be, id, user.id, r => {
    if (r.kind !== 'pool') return
    toast({ text: poolText(r), tone: 'info' })
    if (isGm) setWatching(r)
  })
  const { campaign, characters, members, rolls } = live
  const isGm = campaign?.gm_id === user.id
  const [settings, setSettings] = useState(false)
  const [roller, setRoller] = useState(false)
  const [undoing, setUndoing] = useState<Roll | null>(null)
  const rolling = useAsync()
  const media = useLiveList(be, id, cid => be.listMedia(cid), 'onMedia')
  const player = usePlayer(media.items)

  if (live.loading) return <div className="center-screen"><Spinner /></div>
  if (!campaign) return <div className="center-screen"><ErrorLine error={live.error ?? 'Campagna non trovata.'} /><a href="#/ws">Torna alla home</a></div>
  // scheda spenta dal master: torno al tavolo
  if ((campaign.hidden_tabs ?? []).includes(tab)) { location.hash = `#/c/${id}`; return null }
  if (campaign.solo) { location.hash = '#/ws'; return null }

  const mine = characters.filter(c => c.owner_id === user.id)
  async function roll(req: PoolRequest, characterId: string | null = null) {
    const r = await rolling.run(() => be.rollPool(id, characterId, req))
    if (!r) { toast({ text: rolling.error ?? 'Tiro non riuscito', tone: 'error' }); return }
    live.addRoll(r)
    setRoller(false)
    setWatching(r)
  }

  return (
    <>
      <TopBar game="wildsea" title={campaign.name} back="#/ws" right={isGm && <button className="btn btn-ghost small" onClick={() => setSettings(true)}>Gestisci</button>} />
      <TabsNav active={tab}>
        {(Object.keys(TAB_LABEL) as WsTab[]).filter(t => !(campaign.hidden_tabs ?? []).includes(t)).filter(t => t !== 'lucciola' || isGm).map(t => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'sel' : ''}
            onClick={() => go(t === 'tavolo' ? `/c/${id}` : `/c/${id}/${t}`)}>{TAB_LABEL[t]}</button>
        ))}
      </TabsNav>
      <main className={`page tab-page ws-page ${player.current ? 'with-player' : ''}`}>
        {tab === 'tavolo' && <ArchivedBanner at={campaign.archived_at} isGm={isGm} onRestore={() => live.patchCampaign({ archived_at: null })} />}
        {tab === 'calendario' && <NextSession campaignId={id} campaignName={campaign.name} isGm={isGm} members={members} />}
        {tab === 'nave' && <ShipTab be={be} campaignId={id} onRollRating={(label, dice) => roll({ label, dice, cut: 0, type: 'nave' })} />}
        {tab === 'lucciola' && isGm && <LucciolaTab be={be} campaignId={id} characters={characters} patchCharacter={live.patchCharacter} />}
        {tab === 'appunti' && (isGm
          ? <><GmNotes be={be} campaignId={id} game="wildsea" /><SharedPlayerNotes be={be} campaignId={id} me={user.id} members={members} /></>
          : <PlayerNotes be={be} campaignId={id} me={user.id} members={members} />)}
        {tab === 'materiali' && <HandoutsTab campaignId={id} isGm={isGm} members={members} />}
        {tab === 'storia' && <Chronicle campaignId={id} isGm={isGm} members={members} />}
        {tab === 'mappa' && <MapTab campaignId={id} isGm={isGm} characters={characters} />}
        {tab === 'galleria' && <Gallery campaignId={id} media={media.items} reload={media.reload} isGm={isGm} />}
        {tab === 'musica' && <Music campaignId={id} media={media.items} reload={media.reload} isGm={isGm} p={player} />}
        {tab === 'tavolo' && (
          <div className={isGm ? 'gm-grid ws-gm' : ''}>
            {campaign.description && <p className="premise">{campaign.description}</p>}
            {isGm && <PinnedNotes be={be} campaignId={id} href={`#/c/${id}/appunti`} />}
            {!isGm && (
              <section>
                <h2>I tuoi personaggi</h2>
                {mine.length === 0 && <p className="empty">{campaign.oneshot ? 'La Lucciola può assegnarti uno dei personaggi che ha preparato. Se preferisci, puoi anche crearne uno o portare una tua scheda.' : 'Non hai ancora un personaggio in questa ciurma.'}</p>}
                <div className="mine-list">
                  {mine.map(c => (
                    <a key={c.id} className="mine-item" href={`#/pg/${c.id}`} style={accentVars(ws(c))}>
                      <Avatar url={ws(c).portrait_url} name={c.name} accent={ws(c).accent} accent2={ws(c).accent2} size={40} />
                      <span className="mine-name">{c.name}</span>
                      <span className="mine-go">Apri la scheda</span>
                    </a>
                  ))}
                </div>
                {mine.length === 0 && !campaign.archived_at && (
                  <div className="btn-row">
                    <button className="btn btn-primary" onClick={() => go(`/c/${id}/nuovo`)}>Crea un personaggio</button>
                    <BringCharacter campaignId={id} game="wildsea" accent={c => ws(c)} />
                  </div>
                )}
              </section>
            )}
            <section className="gm-party">
              <h2>La ciurma</h2>
              {characters.length === 0 && <p className="empty">Quando i giocatori entrano con il codice e creano il personaggio, compaiono qui.</p>}
              <div className="ws-crew">
                {characters.map(c => <CrewCard key={c.id} c={c} owner={campaign.oneshot && c.owner_id === campaign.gm_id ? 'Da assegnare' : ownerName(members, c.owner_id)} mine={c.owner_id === user.id} />)}
              </div>
            </section>
            {isGm && campaign.oneshot && <OneshotCast campaignId={id} gmId={campaign.gm_id} characters={characters} members={members} look={c => ws(c)} />}
            <section className="gm-log">
              <div className="section-head">
                <h2>Tiri della sessione</h2>
                {isGm && <button className="btn btn-ghost small" onClick={() => setRoller(true)}>Tira i dadi</button>}
              </div>
              <WsRollLog rolls={rolls} limit={20} onUndo={isGm ? setUndoing : undefined} />
            </section>
            {!isGm && <LeaveCampaign campaignId={id} name={campaign.name} home="/ws" />}
          </div>
        )}
      </main>

      {!isGm && tab !== 'materiali' && <HandoutInbox campaignId={id} members={members} onOpenAll={() => go(`/c/${id}/materiali`)} />}
      {tab !== 'musica' && <MiniPlayer p={player} onOpen={() => go(`/c/${id}/musica`)} />}
      {watching && <WsDiceOverlay roll={watching} onClose={() => setWatching(null)} />}
      {isGm && <PoolRoller open={roller} onClose={() => setRoller(false)} sheet={null} onRoll={r => roll(r)} busy={rolling.busy} />}
      {isGm && undoing && (
        <Sheet open onClose={() => setUndoing(null)} title="Elimina tiro">
          <p>Eliminare il tiro di {undoing.roller_name}{undoing.label ? ` (${undoing.label})` : ''}? Sparisce per tutti.</p>
          <button className="btn btn-danger" onClick={async () => {
            try { await be.undoRoll(undoing.id, false); live.removeRoll(undoing.id); toast({ text: 'Tiro eliminato' }) }
            catch (e) { toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) }
            setUndoing(null)
          }}>Elimina</button>
        </Sheet>
      )}
      {isGm && <CampaignSettings open={settings} onClose={() => setSettings(false)} campaignId={id} home="/ws"
        name={campaign.name} description={campaign.description} members={members} inviteCode={campaign.invite_code} game="wildsea"
        logo={campaign.logo_url} patchCampaign={live.patchCampaign} archived={campaign.archived_at}
        hiddenTabs={campaign.hidden_tabs ?? []} tabs={Object.keys(TAB_LABEL) as CampaignTab[]} />}
    </>
  )
}

/** Scheda corta di un membro della ciurma: aspetti con il loro tracciato, fardelli, risorse. */
function CrewCard({ c, owner, mine }: { c: Character; owner?: string; mine: boolean }) {
  const s = ws(c)
  const mire = s.mires.reduce((n, m) => n + marks(m.track), 0)
  const res = Object.values(s.res).reduce((n, l) => n + l.length, 0)
  return (
    <a className={`ws-crew-card ${mine ? 'mine' : ''}`} href={`#/pg/${c.id}`} style={accentVars(s)}>
      <header>
        <Avatar url={s.portrait_url} name={c.name} accent={s.accent} accent2={s.accent2} size={44} />
        <span>
          <b>{c.name}</b>
          <small>{[s.ruolo, owner].filter(Boolean).join(', ')}</small>
        </span>
      </header>
      {s.aspects.length > 0 && (
        <ul className="ws-crew-aspects">
          {s.aspects.map(a => <li key={a.id}><span>{a.name}</span><Track size="sm" label={a.name} track={a.track} /></li>)}
        </ul>
      )}
      <p className="ws-crew-meta">
        <span>Fardello {mire}/6</span>
        <span>{res} {res === 1 ? 'risorsa' : 'risorse'}</span>
        {s.temps.length > 0 && <span>{s.temps.length} {s.temps.length === 1 ? 'tracciato temporaneo' : 'tracciati temporanei'}</span>}
      </p>
    </a>
  )
}
