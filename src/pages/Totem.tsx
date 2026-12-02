import { useEffect, useState } from 'react'
import { TabsNav } from '../components/TabsNav'
import { useApp } from '../App'
import { useCampaignLive } from '../lib/live'
import { go, type CampaignTab } from '../lib/router'
import type { Campaign, Character, Roll } from '../lib/types'
import { ErrorLine, Sheet, Spinner, useAsync, useToast } from '../components/ui'
import { useDraft } from '../lib/draft'
import { TopBar } from '../components/TopBar'
import { AccentPicker, Avatar, PortraitPicker, accentVars } from '../components/Portrait'
import { useLiveList } from '../lib/liveList'
import { MapTab } from '../components/MapTab'
import { Gallery } from '../components/Gallery'
import { MiniPlayer, Music, usePlayer } from '../components/Music'
import { CampaignSettings } from './Campaign'
import { ARCHETIPI, archetipo, FASI, FINALI, maxTraumi, STATUS_LABEL, tt, coinText, type ArchetipoId, type CercStatus, type TtSheet } from '../lib/totem'
import { CoinLog, CoinOverlay, CoinSheet, Coin } from '../components/totem/Coin'
import { SpiritBoard } from '../components/totem/Board'
import { SpiritTab, useTableState } from '../components/totem/Spirit'
import { BlurArea, BlurInput } from '../components/ws/bits'
import { GmNotes, PinnedNotes } from '../components/GmNotes'
import { HandoutInbox, HandoutsTab } from '../components/Handouts'
import { NextSession } from '../components/NextSession'
import { PlayerNotes, SharedPlayerNotes } from '../components/PlayerNotes'
import { ArchivedBanner, LeaveCampaign } from '../components/CampaignLife'


type TtTab = Extract<CampaignTab, 'tavolo' | 'mappa' | 'spirito' | 'appunti' | 'materiali' | 'galleria' | 'musica' | 'calendario'>
const TAB_LABEL: Record<TtTab, string> = { tavolo: 'Tavolo', mappa: 'Mappa', spirito: 'Spirito', appunti: 'Appunti', materiali: 'Materiali', galleria: 'Galleria', musica: 'Musica', calendario: 'Calendario' }

/* =================================================================== serata */

export function TtCampaignPage({ id, tab: rawTab }: { id: string; tab: CampaignTab }) {
  const { be, user } = useApp()
  const toast = useToast()
  const tab: TtTab = rawTab in TAB_LABEL ? rawTab as TtTab : 'tavolo'
  const [watching, setWatching] = useState<Roll | null>(null)
  const live = useCampaignLive(be, id, user.id, r => {
    if (r.kind !== 'coin') return
    toast({ text: coinText(r), tone: 'info' })
    setWatching(r)
  })
  const { campaign, characters, members, rolls } = live
  const isGm = campaign?.gm_id === user.id
  const table = useTableState(be, id)
  const [settings, setSettings] = useState(false)
  const [coin, setCoin] = useState(false)
  const [undoing, setUndoing] = useState<Roll | null>(null)
  const flipping = useAsync()
  const media = useLiveList(be, id, cid => be.listMedia(cid), 'onMedia')
  const player = usePlayer(media.items)

  if (live.loading) return <div className="center-screen"><Spinner /></div>
  if (!campaign) return <div className="center-screen"><ErrorLine error={live.error ?? 'Serata non trovata.'} /><a href="#/tt">Torna alla home</a></div>
  // scheda spenta dal master: torno al tavolo
  if ((campaign.hidden_tabs ?? []).includes(tab)) { location.hash = `#/c/${id}`; return null }

  const mine = characters.filter(c => c.owner_id === user.id)
  const fase = FASI.find(f => f.id === (table.state.fase ?? 1))!
  async function flip(req: { label: string; fatal: 'testa' | 'croce' }) {
    const r = await flipping.run(() => be.rollCoin(id, null, req))
    if (!r) { toast({ text: flipping.error ?? 'Lancio non riuscito', tone: 'error' }); return }
    live.addRoll(r); setCoin(false); setWatching(r)
  }

  return (
    <>
      <TopBar game="totem" title={campaign.name} back="#/tt" right={isGm && <button className="btn btn-ghost small" onClick={() => setSettings(true)}>Gestisci</button>} />
      <TabsNav active={tab}>
        {(Object.keys(TAB_LABEL) as TtTab[]).filter(t => !(campaign.hidden_tabs ?? []).includes(t)).filter(t => t !== 'spirito' || isGm).map(t => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'sel' : ''}
            onClick={() => go(t === 'tavolo' ? `/c/${id}` : `/c/${id}/${t}`)}>{TAB_LABEL[t]}</button>
        ))}
      </TabsNav>
      <main className={`page tab-page tt-page ${player.current ? 'with-player' : ''}`}>
        {tab === 'tavolo' && <ArchivedBanner at={campaign.archived_at} isGm={isGm} onRestore={() => live.patchCampaign({ archived_at: null })} />}
        {tab === 'calendario' && <NextSession campaignId={id} campaignName={campaign.name} isGm={isGm} members={members} />}
        {tab === 'spirito' && isGm && <SpiritTab be={be} campaignId={id} characters={characters} patchCharacter={live.patchCharacter} table={table} />}
        {tab === 'appunti' && (isGm
          ? <><GmNotes be={be} campaignId={id} game="totem" /><SharedPlayerNotes be={be} campaignId={id} me={user.id} members={members} /></>
          : <PlayerNotes be={be} campaignId={id} me={user.id} members={members} />)}
        {tab === 'materiali' && <HandoutsTab campaignId={id} isGm={isGm} members={members} />}
        {tab === 'mappa' && <MapTab campaignId={id} isGm={isGm} characters={characters} />}
        {tab === 'galleria' && <Gallery campaignId={id} media={media.items} reload={media.reload} isGm={isGm} />}
        {tab === 'musica' && <Music campaignId={id} media={media.items} reload={media.reload} isGm={isGm} p={player} />}
        {tab === 'tavolo' && (
          <div className="tt-table">
            <section className="tt-board-wrap">
              <p className="tt-fase-now"><span>Fase {fase.id}</span> {fase.name}</p>
              <SpiritBoard msg={table.state.msg} timer={table.state.timer} />
            </section>
            {table.state.finale != null && (
              <section className={`panel tt-finale f${table.state.finale}`}>
                <b>Finale {FINALI[table.state.finale].name}</b>
                <p>{FINALI[table.state.finale].text}</p>
              </section>
            )}
            {campaign.description && <p className="premise">{campaign.description}</p>}
            {isGm && <PinnedNotes be={be} campaignId={id} href={`#/c/${id}/appunti`} />}
            {!isGm && (
              <section>
                <h2>Il tuo Cercatore</h2>
                {mine.length === 0 && <p className="empty">Non hai ancora un Cercatore in questa serata.</p>}
                <div className="mine-list">
                  {mine.map(c => (
                    <a key={c.id} className="mine-item" href={`#/pg/${c.id}`} style={accentVars(tt(c))}>
                      <Avatar url={tt(c).portrait_url} name={c.name} accent={tt(c).accent} accent2={tt(c).accent2} size={40} />
                      <span className="mine-name">{c.name}</span>
                      <span className="mine-go">Apri la scheda</span>
                    </a>
                  ))}
                </div>
                {mine.length === 0 && <button className="btn btn-primary" onClick={() => go(`/c/${id}/nuovo`)}>Crea il tuo Cercatore</button>}
              </section>
            )}
            <section>
              <h2>I Cercatori</h2>
              {characters.length === 0 && <p className="empty">Quando i giocatori entrano con il codice e creano il Cercatore, compaiono qui.</p>}
              <div className="tt-seekers">
                {characters.map(c => <SeekerCard key={c.id} c={c} open={isGm || c.owner_id === user.id} />)}
              </div>
              {!isGm && characters.length > 0 && <p className="hint">Le schede degli altri non si guardano: sanno di te solo quello che racconti.</p>}
            </section>
            <section>
              <div className="section-head">
                <h2>Le Prove</h2>
                {isGm && <button className="btn btn-ghost small" onClick={() => setCoin(true)}>Lancia la moneta</button>}
              </div>
              <CoinLog rolls={rolls} onUndo={isGm ? setUndoing : undefined} />
            </section>
            {!isGm && <LeaveCampaign campaignId={id} name={campaign.name} home="/tt" word="serata" personal={false} />}
          </div>
        )}
      </main>
      {!isGm && tab !== 'materiali' && <HandoutInbox campaignId={id} members={members} onOpenAll={() => go(`/c/${id}/materiali`)} />}
      {tab !== 'musica' && <MiniPlayer p={player} onOpen={() => go(`/c/${id}/musica`)} />}
      {watching && <CoinOverlay roll={watching} onClose={() => setWatching(null)} />}
      <CoinSheet open={coin} onClose={() => setCoin(false)} onFlip={flip} busy={flipping.busy} />
      {isGm && undoing && (
        <Sheet open onClose={() => setUndoing(null)} title="Elimina Prova">
          <p>Eliminare la Prova di {undoing.roller_name}? Sparisce per tutti.</p>
          <button className="btn btn-danger" onClick={async () => {
            try { await be.undoRoll(undoing.id, false); live.removeRoll(undoing.id) } catch (e) { toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) }
            setUndoing(null)
          }}>Elimina</button>
        </Sheet>
      )}
      {isGm && <CampaignSettings open={settings} onClose={() => setSettings(false)} campaignId={id} home="/tt"
        name={campaign.name} description={campaign.description} members={members} inviteCode={campaign.invite_code} game="totem"
        logo={campaign.logo_url} patchCampaign={live.patchCampaign} archived={campaign.archived_at}
        hiddenTabs={campaign.hidden_tabs ?? []} tabs={Object.keys(TAB_LABEL) as CampaignTab[]} />}
    </>
  )
}

function SeekerCard({ c, open }: { c: Character; open: boolean }) {
  const s = tt(c)
  const a = archetipo(s.archetipo)
  const max = maxTraumi(s)
  const inner = (
    <>
      <Avatar url={s.portrait_url} name={c.name} accent={s.accent} accent2={s.accent2} size={44} />
      <span className="tt-seek-main">
        <b>{c.name}</b>
        <small>{a?.name ?? 'Cercatore'}{s.status !== 'vivo' ? `, ${STATUS_LABEL[s.status].toLowerCase()}` : ''}</small>
        <span className="tt-scars" aria-label={`${s.traumi.length} Traumi su ${max}`}>
          {Array.from({ length: max }, (_, i) => <i key={i} className={i < s.traumi.length ? 'on' : ''} />)}
        </span>
      </span>
    </>
  )
  return open
    ? <a className={`tt-seek ${s.status}`} href={`#/pg/${c.id}`} style={accentVars(s)}>{inner}</a>
    : <div className={`tt-seek ${s.status}`} style={accentVars(s)}>{inner}</div>
}

/* =================================================================== scheda */

export function TtCharacterPage({ id }: { id: string }) {
  const { be, user } = useApp()
  const toast = useToast()
  const [campaignId, setCampaignId] = useState<string>()
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [coin, setCoin] = useState<string | null>(null)
  const [overlay, setOverlay] = useState<Roll | null>(null)
  const [editing, setEditing] = useState(false)
  const flipping = useAsync()
  useEffect(() => { be.getCharacter(id).then(c => setCampaignId(c.campaign_id)).catch(e => setLoadErr(e.message)) }, [be, id])
  const live = useCampaignLive(be, campaignId, user.id, r => { if (r.kind === 'coin') toast({ text: coinText(r), tone: 'info' }) })
  const table = useTableState(be, campaignId ?? '')
  const c = live.characters.find(x => x.id === id)

  if (loadErr) return <div className="center-screen"><ErrorLine error={loadErr} /><a href="#/tt">Torna alla home</a></div>
  if (!campaignId || live.loading || !live.campaign) return <div className="center-screen"><Spinner /></div>
  if (!c) return <div className="center-screen"><p>Questo Cercatore non esiste più.</p><a href={`#/c/${campaignId}`}>Torna alla serata</a></div>

  const s = tt(c)
  const a = archetipo(s.archetipo)
  const isGm = live.campaign.gm_id === user.id
  const canEdit = c.owner_id === user.id || isGm
  const back = `#/c/${campaignId}`
  const patch = (p: Partial<Character>) => live.patchCharacter(c.id, p).catch(e => toast({ text: e.message, tone: 'error' }))
  const patchData = (p: Partial<TtSheet>) => patch({ data: { ...(c.data as object), ...p } as Character['data'] })
  const max = maxTraumi(s)
  async function flip(req: { label: string; fatal: 'testa' | 'croce' }) {
    const r = await flipping.run(() => be.rollCoin(campaignId!, c!.id, req))
    if (!r) { toast({ text: flipping.error ?? 'Lancio non riuscito', tone: 'error' }); return }
    live.addRoll(r); setCoin(null); setOverlay(r)
  }
  const traumi = Array.from({ length: max }, (_, i) => s.traumi[i] ?? '')
  const nodi = Array.from({ length: Math.max(3, s.nodi.length) }, (_, i) => s.nodi[i] ?? '')

  return (
    <div className={`char-page tt-char st-${s.status}`} style={accentVars(s)}>
      <TopBar game="totem" title={live.campaign.name} back={back} right={canEdit && <button className="btn btn-ghost small" onClick={() => setEditing(true)}>Modifica</button>} />
      <main className="page tt-sheet">
        <header className="tt-sheet-head">
          <Avatar url={s.portrait_url} name={c.name} accent={s.accent} accent2={s.accent2} size={76} />
          <div>
            <h1 className="char-name">{c.name}</h1>
            <p className="char-line">{a?.name ?? 'Cercatore'}{s.status !== 'vivo' && <em className="tt-status"> {STATUS_LABEL[s.status]}</em>}</p>
          </div>
        </header>

        <section className="tt-board-mini">
          <SpiritBoard msg={table.state.msg} timer={table.state.timer} compact />
        </section>

        {a && (
          <section className="tt-paper tt-power">
            <h2>{a.name}: caratteristica speciale</h2>
            <p>{a.power}</p>
            <small>{a.when}</small>
          </section>
        )}

        <div className="tt-grid">
          <Paper title="Background" value={s.background} canEdit={canEdit} onCommit={v => patchData({ background: v })} />
          <Paper title="Qual è la tua relazione con il Luogo Infestato?" value={s.relazione} canEdit={canEdit} onCommit={v => patchData({ relazione: v })} />
          <Paper title="Qual è lo scopo della tua Ricerca?" value={s.scopo} canEdit={canEdit} onCommit={v => patchData({ scopo: v })} />
          <section className="tt-paper">
            <h2>Quali oggetti hai con te?</h2>
            <ul className="tt-items">
              {s.oggetti.map((o, i) => (
                <li key={i}>{canEdit
                  ? <BlurInput value={o} placeholder={['Una torcia', 'Il diario del nonno', 'Un rosario spezzato'][i] ?? 'Un oggetto'} aria-label={`Oggetto ${i + 1}`} onCommit={v => patchData({ oggetti: s.oggetti.map((x, j) => (j === i ? v : x)) })} />
                  : <span>{o || '—'}</span>}</li>
              ))}
            </ul>
            {canEdit && <button className="btn-link" onClick={() => patchData({ oggetti: [...s.oggetti, ''] })}>Aggiungi un oggetto</button>}
          </section>
        </div>

        <h2 className="tt-row-title">Traumi <small>{s.traumi.filter(Boolean).length} di {max}</small></h2>
        <div className="tt-cards3">
          {traumi.map((t, i) => (
            <section key={i} className={`tt-slot trauma ${t ? 'on' : ''}`}>
              <h3>Trauma {i + 1}</h3>
              {canEdit ? <BlurArea rows={3} value={t} placeholder="Cosa ti ha lasciato lo Spirito" aria-label={`Trauma ${i + 1}`}
                onCommit={v => { const n = traumi.slice(); n[i] = v; while (n.length && !n[n.length - 1]) n.pop(); patchData({ traumi: n }) }} /> : <p>{t || '—'}</p>}
            </section>
          ))}
        </div>
        {s.traumi.filter(Boolean).length >= max && s.status === 'vivo' && <p className="tt-warn">Ultimo Trauma: il Cercatore può cadere sotto il controllo dello Spirito o morire e tornare come Fantasma.</p>}

        <h2 className="tt-row-title">Nodi</h2>
        <div className="tt-cards3">
          {nodi.map((n, i) => (
            <section key={i} className={`tt-slot knot ${n ? 'on' : ''}`}>
              <h3>Nodo {i + 1}</h3>
              {canEdit ? <BlurArea rows={3} value={n} placeholder="Un indizio legato allo Spirito" aria-label={`Nodo ${i + 1}`}
                onCommit={v => { const x = nodi.slice(); x[i] = v; while (x.length && !x[x.length - 1]) x.pop(); patchData({ nodi: x }) }} /> : <p>{n || '—'}</p>}
            </section>
          ))}
        </div>

        {canEdit && (
          <section className="tt-paper">
            <h2>Stato</h2>
            <div className="seg" role="radiogroup" aria-label="Stato del Cercatore">
              {(Object.keys(STATUS_LABEL) as CercStatus[]).map(k => (
                <button key={k} type="button" role="radio" aria-checked={s.status === k} className={s.status === k ? 'sel' : ''} onClick={() => patchData({ status: k })}>{STATUS_LABEL[k]}</button>
              ))}
            </div>
            {s.status === 'posseduto' && <p className="hint">Nei tuoi turni obbedisci allo Spirito, oppure tenti una Prova per resistere, pagando un prezzo.</p>}
            {s.status === 'fantasma' && <p className="hint">Niente caratteristica speciale. Puoi ancora aiutare il gruppo, ma per farti vedere o sentire serve una Prova.</p>}
          </section>
        )}
      </main>

      {canEdit && (
        <button className={`fab tt-fab ${flipping.busy ? 'busy' : ''}`} onClick={() => setCoin('')} aria-label="Lancia la Moneta del Destino">
          <span className="tt-fab-coin" aria-hidden="true"><Coin side="testa" /></span>
          <span>Prova</span>
        </button>
      )}
      <CoinSheet open={coin !== null} onClose={() => setCoin(null)} onFlip={flip} busy={flipping.busy} preset={coin ?? ''} />
      {overlay && <CoinOverlay roll={overlay} onClose={() => setOverlay(null)} />}
      {editing && <TtEditSheet c={c} s={s} onClose={() => setEditing(false)} patch={patch}
        onDelete={async () => { await be.deleteCharacter(c.id); location.hash = back }} />}
    </div>
  )
}

function Paper({ title, value, canEdit, onCommit }: { title: string; value?: string; canEdit: boolean; onCommit: (v: string) => void }) {
  return (
    <section className="tt-paper">
      <h2>{title}</h2>
      {canEdit ? <BlurArea rows={3} value={value ?? ''} onCommit={onCommit} aria-label={title} /> : <p className="pre">{value || '—'}</p>}
    </section>
  )
}

function TtEditSheet({ c, s, onClose, patch, onDelete }: { c: Character; s: TtSheet; onClose: () => void; patch: (p: Partial<Character>) => void; onDelete: () => Promise<void> }) {
  const { be } = useApp()
  const [name, setName] = useState(c.name)
  const [d, setD] = useState<TtSheet>(() => structuredClone(s))
  const [confirmDel, setConfirmDel] = useState(false)
  const up = useAsync()
  const del = useAsync()
  async function pickPortrait(blob: Blob) {
    const url = await up.run(() => be.uploadPortrait(c.campaign_id, c.id, blob))
    if (!url) return
    const old = d.portrait_url
    setD(x => ({ ...x, portrait_url: url }))
    patch({ data: { ...(c.data as object), portrait_url: url } as Character['data'] })
    if (old) be.deletePortrait(old).catch(() => {})
  }
  return (
    <Sheet open onClose={onClose} title="Modifica Cercatore" wide>
      <p className="field-title">Ritratto</p>
      <PortraitPicker current={d.portrait_url} name={name} accent={d.accent} accent2={d.accent2} busy={up.busy} onPick={pickPortrait}
        onRemove={() => { setD(x => ({ ...x, portrait_url: undefined })); patch({ data: { ...(c.data as object), portrait_url: undefined } as Character['data'] }) }} />
      <ErrorLine error={up.error} />
      <label className="field"><span>Nome</span><input value={name} maxLength={60} onChange={e => setName(e.target.value)} /></label>
      <p className="field-title">Archetipo</p>
      <ArchetipoPick value={d.archetipo} onChange={v => setD(x => ({ ...x, archetipo: v }))} />
      <p className="field-title">Colori</p>
      <AccentPicker accent={d.accent ?? ''} accent2={d.accent2} onChange={(accent, accent2) => setD(x => ({ ...x, accent, accent2 }))} />
      <button className="btn btn-primary btn-block" onClick={() => { patch({ name: name.trim() || c.name, data: { ...(c.data as object), ...d } as Character['data'] }); onClose() }}>Salva</button>
      <hr />
      {!confirmDel
        ? <button className="btn btn-danger" onClick={() => setConfirmDel(true)}>Elimina il Cercatore</button>
        : <div className="confirm-row"><p>Eliminare {c.name}?</p><button className="btn btn-danger" disabled={del.busy} onClick={() => del.run(onDelete)}>Sì, elimina</button><button className="btn btn-ghost" onClick={() => setConfirmDel(false)}>No</button></div>}
    </Sheet>
  )
}

function ArchetipoPick({ value, onChange }: { value?: ArchetipoId; onChange: (v: ArchetipoId) => void }) {
  return (
    <div className="tt-archs">
      {ARCHETIPI.map(a => (
        <button key={a.id} type="button" className={`tt-arch ${value === a.id ? 'sel' : ''}`} aria-pressed={value === a.id} onClick={() => onChange(a.id)}>
          <b>{a.name}</b>
          <small>{a.who}</small>
          <span>{a.power}</span>
          <em>{a.when}</em>
        </button>
      ))}
    </div>
  )
}

/* =================================================================== creazione */

export function TtWizardPage({ campaignId }: { campaignId: string }) {
  const { be } = useApp()
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [name, setName] = useState('')
  const [d, setD] = useState<TtSheet>({ game: 'totem', oggetti: ['', '', ''], traumi: [], nodi: [], status: 'vivo' })
  const [portrait, setPortrait] = useState<{ blob: Blob; url: string } | null>(null)
  const save = useAsync()
  useEffect(() => { be.getCampaign(campaignId).then(setCampaign).catch(() => {}) }, [be, campaignId])
  const draft = useDraft(be, campaignId, 'totem', { name, d }, name, s => { setD(x => ({ ...x, ...s.d })); setName(s.name ?? '') })
  const set = (p: Partial<TtSheet>) => setD(x => ({ ...x, ...p }))
  async function create() {
    const c = await save.run(() => be.createCharacter({
      campaign_id: campaignId, name: name.trim(), level: 1, hp_max: 6, hp_marked: 0, stress_max: 6, stress_marked: 0, hope: 2, armor_max: 0, armor_marked: 0,
      data: { ...d, oggetti: d.oggetti.map(x => x.trim()).filter(Boolean) } as unknown as Character['data'],
    }))
    if (!c) return
    draft.finish()
    if (portrait) {
      try { const url = await be.uploadPortrait(campaignId, c.id, portrait.blob); await be.updateCharacter(c.id, { data: { ...(c.data as object), portrait_url: url } as Character['data'] }) } catch { /* si aggiunge dopo */ }
    }
    go(`/pg/${c.id}`)
  }
  if (!campaign || !draft.ready) return <div className="center-screen"><Spinner /></div>
  const ok = !!name.trim() && !!d.archetipo
  return (
    <>
      <TopBar game="totem" title="Nuovo Cercatore" back={`#/c/${campaignId}`} />
      <main className="page tt-wizard">
        <p className="wizard-help">Ci vogliono cinque minuti. Gli altri giocatori non vedranno la tua scheda: sceglierai tu cosa raccontare.</p>
        <label className="field"><span>Nome</span><input value={name} maxLength={60} autoFocus onChange={e => setName(e.target.value)} placeholder="Drusilla Vance" /></label>
        <p className="field-title">Archetipo</p>
        <ArchetipoPick value={d.archetipo} onChange={v => set({ archetipo: v })} />
        <label className="field"><span>Background</span><textarea rows={2} value={d.background ?? ''} onChange={e => set({ background: e.target.value })} placeholder="Una medium influencer che documenta gli spiriti in diretta" /></label>
        <label className="field"><span>Qual è la tua relazione con il Luogo Infestato?</span><textarea rows={2} value={d.relazione ?? ''} onChange={e => set({ relazione: e.target.value })} placeholder="Legami con le vittime, con la storia del luogo, con lo Spirito" /></label>
        <label className="field"><span>Qual è lo scopo della tua Ricerca?</span><textarea rows={2} value={d.scopo ?? ''} onChange={e => set({ scopo: e.target.value })} placeholder="Dare pace alle vittime, documentare, prendere un cimelio" /></label>
        <p className="field-title">Quali oggetti hai con te? <small>ne bastano tre</small></p>
        {d.oggetti.map((o, i) => <input key={i} className="tt-obj" value={o} onChange={e => set({ oggetti: d.oggetti.map((x, j) => (j === i ? e.target.value : x)) })} placeholder={['Una torcia', 'Il cellulare per la diretta', 'Un rosario spezzato'][i]} aria-label={`Oggetto ${i + 1}`} />)}
        <p className="field-title">Ritratto e colori</p>
        <PortraitPicker current={portrait?.url} name={name} accent={d.accent} accent2={d.accent2} onPick={(blob, url) => setPortrait({ blob, url })} onRemove={() => setPortrait(null)} />
        <AccentPicker accent={d.accent ?? ''} accent2={d.accent2} onChange={(accent, accent2) => set({ accent, accent2 })} />
        <ErrorLine error={save.error} />
        <div className="wizard-nav">
          <button className="btn btn-primary" disabled={!ok || save.busy} onClick={create}>Entra nel Luogo Infestato</button>
        </div>
      </main>
    </>
  )
}
