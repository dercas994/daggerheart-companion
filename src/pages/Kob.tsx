import { useEffect, useMemo, useState } from 'react'
import { TabsNav } from '../components/TabsNav'
import { useApp } from '../App'
import { useCampaignLive } from '../lib/live'
import { go, type CampaignTab } from '../lib/router'
import type { Campaign, Character, KobRollReq, Roll } from '../lib/types'
import { ErrorLine, Sheet, Spinner, Stepper, useAsync, useToast } from '../components/ui'
import { useDraft } from '../lib/draft'
import { TopBar } from '../components/TopBar'
import { AccentPicker, Avatar, PortraitPicker, accentVars } from '../components/Portrait'
import { useLiveList } from '../lib/liveList'
import { MapTab } from '../components/MapTab'
import { Gallery } from '../components/Gallery'
import { MiniPlayer, Music, usePlayer } from '../components/Music'
import { CampaignSettings } from './Campaign'
import { BlurArea, BlurInput } from '../components/ws/bits'
import { GmNotes, PinnedNotes } from '../components/GmNotes'
import { HandoutInbox, HandoutsTab } from '../components/Handouts'
import { NextSession } from '../components/NextSession'
import { PlayerNotes, SharedPlayerNotes } from '../components/PlayerNotes'
import { ArchivedBanner, LeaveCampaign } from '../components/CampaignLife'
import {
  DICE, DIE_WORD, GRADI, REL_LIST, STATS, grado, gradeTrait, kb, kobText, statName, traitLabel, traitNeeds, useKobEntries,
  type Die, type Grado, type KbSheet, type RelList, type Stat,
} from '../lib/kob'
import { traitText, useKbContent, type KbContent, type KbType } from '../lib/kobContent'
import { DieShape, KbRollLog, KbRollSheet } from '../components/kob/KbRoll'
import { SchoolCard, SchoolTab } from '../components/kob/School'

type KbTab = Extract<CampaignTab, 'tavolo' | 'mappa' | 'scuola' | 'appunti' | 'materiali' | 'galleria' | 'musica' | 'calendario'>
const TAB_LABEL: Record<KbTab, string> = { tavolo: 'Tavolo', mappa: 'Mappa', scuola: 'Scuola', appunti: 'Appunti', materiali: 'Materiali', galleria: 'Galleria', musica: 'Musica', calendario: 'Calendario' }

/* =================================================================== campagna */

export function KbCampaignPage({ id, tab: rawTab }: { id: string; tab: CampaignTab }) {
  const { be, user } = useApp()
  const toast = useToast()
  const tab: KbTab = rawTab in TAB_LABEL ? rawTab as KbTab : 'tavolo'
  const live = useCampaignLive(be, id, user.id, r => { if (r.kind === 'kob') toast({ text: kobText(r), tone: 'info' }) })
  const { campaign, characters, members, rolls } = live
  const isGm = campaign?.gm_id === user.id
  const [settings, setSettings] = useState(false)
  const [npc, setNpc] = useState(false)
  const [undoing, setUndoing] = useState<Roll | null>(null)
  const rolling = useAsync()
  const media = useLiveList(be, id, cid => be.listMedia(cid), 'onMedia')
  const player = usePlayer(media.items)
  const content = useKbContent(be)

  if (live.loading) return <div className="center-screen"><Spinner /></div>
  if (!campaign) return <div className="center-screen"><ErrorLine error={live.error ?? 'Campagna non trovata.'} /><a href="#/kob">Torna alla home</a></div>
  // scheda spenta dal master: torno al tavolo
  if ((campaign.hidden_tabs ?? []).includes(tab)) { location.hash = `#/c/${id}`; return null }
  const mine = characters.filter(c => c.owner_id === user.id)

  async function rollNpc(req: KobRollReq) {
    const r = await rolling.run(() => be.rollKob(id, null, req))
    if (!r) { toast({ text: rolling.error ?? 'Tiro non riuscito', tone: 'error' }); return }
    live.addRoll(r); setNpc(false)
  }

  return (
    <>
      <TopBar game="kob" title={campaign.name} back="#/kob" right={isGm && <button className="btn btn-ghost small" onClick={() => setSettings(true)}>Gestisci</button>} />
      <TabsNav active={tab}>
        {(Object.keys(TAB_LABEL) as KbTab[]).filter(t => !(campaign.hidden_tabs ?? []).includes(t)).map(t => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'sel' : ''}
            onClick={() => go(t === 'tavolo' ? `/c/${id}` : `/c/${id}/${t}`)}>{TAB_LABEL[t]}</button>
        ))}
      </TabsNav>
      <main className={`page tab-page kb-page ${player.current ? 'with-player' : ''}`}>
        {tab === 'tavolo' && <ArchivedBanner at={campaign.archived_at} isGm={isGm} onRestore={() => live.patchCampaign({ archived_at: null })} />}
        {tab === 'scuola' && <SchoolTab campaignId={id} isGm={isGm} members={members} characters={characters} />}
        {tab === 'calendario' && <NextSession campaignId={id} campaignName={campaign.name} isGm={isGm} members={members} />}
        {tab === 'appunti' && (isGm
          ? <><GmNotes be={be} campaignId={id} game="kob" /><SharedPlayerNotes be={be} campaignId={id} me={user.id} members={members} /></>
          : <PlayerNotes be={be} campaignId={id} me={user.id} members={members} />)}
        {tab === 'materiali' && <HandoutsTab campaignId={id} isGm={isGm} members={members} />}
        {tab === 'mappa' && <MapTab campaignId={id} isGm={isGm} characters={characters} />}
        {tab === 'galleria' && <Gallery campaignId={id} media={media.items} reload={media.reload} isGm={isGm} />}
        {tab === 'musica' && <Music campaignId={id} media={media.items} reload={media.reload} isGm={isGm} p={player} />}
        {tab === 'tavolo' && (
          <div className="kb-table">
            {campaign.description && <p className="premise">{campaign.description}</p>}
            <SchoolCard campaignId={id} href={`#/c/${id}/scuola`} />
            {isGm && <PinnedNotes be={be} campaignId={id} href={`#/c/${id}/appunti`} />}
            {!isGm && (
              <section>
                <h2>Il tuo personaggio</h2>
                {mine.length === 0 && <p className="empty">Non hai ancora un personaggio. Di solito lo si crea al tavolo, dopo aver inventato la scuola insieme.</p>}
                <div className="mine-list">
                  {mine.map(c => (
                    <a key={c.id} className="mine-item" href={`#/pg/${c.id}`} style={accentVars(kb(c))}>
                      <Avatar url={kb(c).portrait_url} name={c.name} accent={kb(c).accent} accent2={kb(c).accent2} size={40} />
                      <span className="mine-name">{c.name}</span>
                      <span className="mine-go">Apri la scheda</span>
                    </a>
                  ))}
                </div>
                {mine.length === 0 && !campaign.archived_at && <button className="btn btn-primary" onClick={() => go(`/c/${id}/nuovo`)}>Crea il personaggio</button>}
              </section>
            )}
            <section>
              <h2>Il gruppo</h2>
              {characters.length === 0 && <p className="empty">Quando i giocatori entrano con il codice e creano il personaggio, compaiono qui.</p>}
              <div className="kb-party">{characters.map(c => <KbCard key={c.id} c={c} content={content} />)}</div>
            </section>
            <section>
              <div className="section-head">
                <h2>Tiri della sessione</h2>
                {isGm && <button className="btn btn-ghost small" onClick={() => setNpc(true)}>Tira per un PNG</button>}
              </div>
              <KbRollLog rolls={rolls} onUndo={isGm ? setUndoing : undefined} />
            </section>
            {!isGm && <LeaveCampaign campaignId={id} name={campaign.name} home="/kob" />}
          </div>
        )}
      </main>
      {!isGm && tab !== 'materiali' && <HandoutInbox campaignId={id} members={members} onOpenAll={() => go(`/c/${id}/materiali`)} />}
      {tab !== 'musica' && <MiniPlayer p={player} onOpen={() => go(`/c/${id}/musica`)} />}
      {isGm && <KbRollSheet open={npc} onClose={() => setNpc(false)} sheet={null} onRoll={rollNpc} busy={rolling.busy} content={content} />}
      {isGm && undoing && (
        <Sheet open onClose={() => setUndoing(null)} title="Elimina tiro">
          <p>Eliminare il tiro di {undoing.roller_name}? Sparisce per tutti (i segnalini non tornano da soli: sistemali sulla scheda).</p>
          <button className="btn btn-danger" onClick={async () => {
            try { await be.undoRoll(undoing.id, false); live.removeRoll(undoing.id) } catch (e) { toast({ text: e instanceof Error ? e.message : String(e), tone: 'error' }) }
            setUndoing(null)
          }}>Elimina</button>
        </Sheet>
      )}
      {isGm && <CampaignSettings open={settings} onClose={() => setSettings(false)} campaignId={id} home="/kob"
        name={campaign.name} description={campaign.description} members={members} inviteCode={campaign.invite_code} game="kob"
        logo={campaign.logo_url} patchCampaign={live.patchCampaign} archived={campaign.archived_at}
        hiddenTabs={campaign.hidden_tabs ?? []} tabs={Object.keys(TAB_LABEL) as CampaignTab[]} />}
    </>
  )
}

function KbCard({ c, content }: { c: Character; content: KbContent | null }) {
  const s = kb(c)
  const g = grado(s.grado)
  return (
    <a className="kb-card" href={`#/pg/${c.id}`} style={accentVars(s)}>
      <Avatar url={s.portrait_url} name={c.name} accent={s.accent} accent2={s.accent2} size={46} />
      <span className="kb-card-main">
        <b>{c.name}</b>
        <small>{[s.tipo, g?.name].filter(Boolean).join(' · ') || 'Studente'}</small>
        <span className="kb-card-dice">
          {STATS.map(st => s.dice[st.id] && <span key={st.id} title={`${st.name} d${s.dice[st.id]}`}><DieShape sides={s.dice[st.id]!} size={22} /><i>{st.name.slice(0, 3)}</i></span>)}
        </span>
      </span>
      <span className="kb-card-tok" title="Segnalini Avversità"><b>{s.tokens}</b><small>segnalini</small></span>
      {(s.pauraOra ?? 0) > 0 && <span className="kb-card-fear" title={s.paura}>paura −{s.pauraOra}</span>}
      {content == null && null}
    </a>
  )
}

/* =================================================================== scheda */

export function KbCharacterPage({ id }: { id: string }) {
  const { be, user } = useApp()
  const toast = useToast()
  const [campaignId, setCampaignId] = useState<string>()
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [rollOpen, setRollOpen] = useState<{ stat: Stat | null; magic: boolean } | null>(null)
  const [editing, setEditing] = useState(false)
  const rolling = useAsync()
  const content = useKbContent(be)
  useEffect(() => { be.getCharacter(id).then(c => setCampaignId(c.campaign_id)).catch(e => setLoadErr(e.message)) }, [be, id])
  const live = useCampaignLive(be, campaignId, user.id, r => { if (r.kind === 'kob') toast({ text: kobText(r), tone: 'info' }) })
  const c = live.characters.find(x => x.id === id)

  if (loadErr) return <div className="center-screen"><ErrorLine error={loadErr} /><a href="#/kob">Torna alla home</a></div>
  if (!campaignId || live.loading || !live.campaign) return <div className="center-screen"><Spinner /></div>
  if (!c) return <div className="center-screen"><p>Questo personaggio non esiste più.</p><a href={`#/c/${campaignId}`}>Torna alla campagna</a></div>

  const s = kb(c)
  const isGm = live.campaign.gm_id === user.id
  const canEdit = c.owner_id === user.id || isGm
  const back = `#/c/${campaignId}`
  const patch = (p: Partial<Character>) => live.patchCharacter(c.id, p).catch(e => toast({ text: e.message, tone: 'error' }))
  const patchData = (p: Partial<KbSheet>) => patch({ data: { ...(c.data as object), ...p } as Character['data'] })
  const type = content?.types.find(t => t.name === s.tipo)
  const g = grado(s.grado)
  const broom = content?.brooms.find(b => b.name === s.scopa?.marca)
  async function doRoll(req: KobRollReq) {
    const r = await rolling.run(() => be.rollKob(campaignId!, c!.id, req))
    if (!r) { toast({ text: rolling.error ?? 'Tiro non riuscito', tone: 'error' }); return }
    live.addRoll(r); setRollOpen(null)
    toast({ text: kobText(r), tone: (r.dice as { success?: boolean } | null)?.success === false ? 'error' : 'info' })
  }
  const myRolls = live.rolls.filter(r => r.character_id === c.id)

  return (
    <div className="char-page kb-char" style={accentVars(s)}>
      <TopBar game="kob" title={live.campaign.name} back={back} right={canEdit && <button className="btn btn-ghost small" onClick={() => setEditing(true)}>Modifica</button>} />
      <main className="page kb-sheet">
        <header className="kb-sheet-head">
          <Avatar url={s.portrait_url} name={c.name} accent={s.accent} accent2={s.accent2} size={84} />
          <div>
            <h1 className="char-name">{c.name}</h1>
            <p className="char-line">{[s.tipo, g?.name].filter(Boolean).join(' · ')}{s.pronomi ? ` · ${s.pronomi}` : ''}{s.eta ? ` · ${s.eta} anni` : ''}</p>
          </div>
        </header>

        <section className="kb-tokens-bar">
          <div className="kb-tokens">
            <span className="kb-tok-n" aria-live="polite">{s.tokens}</span>
            <span><b>Segnalini Avversità</b><small>Li guadagni fallendo: ognuno vale +1 a un tiro, tuo o di un amico.</small></span>
            {canEdit && <Stepper value={s.tokens} min={0} max={40} onChange={v => patchData({ tokens: v })} />}
          </div>
          <div className={`kb-fear ${(s.pauraOra ?? 0) > 0 ? 'on' : ''}`}>
            <span><b>Paura</b> {s.paura || <em>non ancora scelta</em>}</span>
            <div className="seg small" role="radiogroup" aria-label="La paura è in scena?">
              {[0, 1, 2, 3].map(n => (
                <button key={n} type="button" role="radio" aria-checked={(s.pauraOra ?? 0) === n} disabled={!canEdit} className={(s.pauraOra ?? 0) === n ? 'sel' : ''} onClick={() => patchData({ pauraOra: n })}>{n === 0 ? 'Lontana' : `−${n}`}</button>
              ))}
            </div>
          </div>
        </section>

        <section>
          <div className="section-head"><h2>Caratteristiche</h2>{canEdit && <button className="btn btn-ghost small" onClick={() => setRollOpen({ stat: null, magic: true })}>Lancia una magia</button>}</div>
          <div className="kb-stats">
            {STATS.map(st => {
              const d = s.dice[st.id]
              const gb = g?.bonus.includes(st.id)
              return (
                <button key={st.id} type="button" className={`kb-stat s${d ?? 0}`} disabled={!canEdit || !d} onClick={() => setRollOpen({ stat: st.id, magic: false })}>
                  {d ? <DieShape sides={d} size={46} /> : <span className="kb-die-none">?</span>}
                  <b>{st.name}{gb ? <sup>+1</sup> : null}</b>
                  <small>{d ? DIE_WORD[d] : 'senza dado'}</small>
                </button>
              )
            })}
          </div>
          <p className="hint">Tocca una caratteristica per tirare. {g ? `${g.name}: +1 a ${g.bonus.map(statName).join(' e ')}.` : ''}</p>
        </section>

        <section className="kb-two">
          <div className="kb-paper">
            <h2>Pregi</h2>
            {s.pregi.length === 0 && <p className="empty">Nessun pregio.</p>}
            <ul className="kb-traits">
              {s.pregi.map((p, i) => (
                <li key={i}><b>{traitLabel(p)}{p.free && <small> dal grado</small>}</b><span>{traitText(content, p.name) ?? ''}</span></li>
              ))}
            </ul>
          </div>
          <div className="kb-paper">
            <h2>Difetti</h2>
            <p className="kb-flaws">{s.difetti.length ? s.difetti.join(', ') : '—'}</p>
            <p className="hint">Non danno regole: dicono come interpretarlo.</p>
            <h2>Bacchetta</h2>
            <p>{s.bacchetta?.legno || '—'}{s.bacchetta?.nucleo ? `, nucleo di ${s.bacchetta.nucleo}` : ''}</p>
            <p className="hint">{[s.bacchetta?.legnoStat && `+1 magia di ${statName(s.bacchetta.legnoStat)}`, s.bacchetta?.nucleoStat && `+1 magia di ${statName(s.bacchetta.nucleoStat)}`].filter(Boolean).join(', ')}</p>
            <h2>Scopa</h2>
            <p>{s.scopa?.marca || '—'}{s.scopa?.nome ? ` “${s.scopa.nome}”` : ''}</p>
            {broom && <p className="hint">{broom.pilot}. Solo in sella: {broom.text}</p>}
          </div>
        </section>

        <div className="kb-grid">
          <Field title="Motivazione" value={s.motivazione} canEdit={canEdit} onCommit={v => patchData({ motivazione: v })} ph="Cosa ti spinge, anche se non lo dici a tutti" />
          <Field title="Di cosa hai paura" value={s.paura} canEdit={canEdit} onCommit={v => patchData({ paura: v })} ph="Quando la affronti: solo Decisioni Avventate e fino a −3" />
          <Field title="Famiglio" value={s.famiglio} canEdit={canEdit} onCommit={v => patchData({ famiglio: v })} ph="Nome e aspetto: riflette una parte di te" />
          <Field title="Nella borsa" value={s.borsa} canEdit={canEdit} onCommit={v => patchData({ borsa: v })} ph="Oggetti, pozioni, e anche i vantaggi che ti porti dietro" />
          <Field title={g?.id === 'universitario' ? 'La lezione che preferisci (e il tuo studente migliore)' : 'La lezione preferita (e chi la insegna)'} value={[s.lezione, s.persona].filter(Boolean).join(' · ')} canEdit={canEdit}
            onCommit={v => { const [a, ...b] = v.split(' · '); patchData({ lezione: a, persona: b.join(' · ') }) }} ph="Pozioni · Prof. Saucer" />
          <Field title="Descrizione" value={s.descrizione} canEdit={canEdit} onCommit={v => patchData({ descrizione: v })} ph="Come ti vedono gli altri" />
        </div>

        {type && (
          <section className="kb-paper kb-type-qs">
            <h2>Domande del tuo tipo <small>da condividere almeno con il master</small></h2>
            {type.questions.map((q, i) => (
              <label key={i} className="field"><span>{q}</span>
                {canEdit ? <BlurArea rows={2} value={s.risposte?.[i] ?? ''} onCommit={v => { const r = [...(s.risposte ?? ['', ''])]; r[i] = v; patchData({ risposte: r }) }} /> : <p className="pre">{s.risposte?.[i] || '—'}</p>}
              </label>
            ))}
          </section>
        )}

        <Bonds campaignId={campaignId} c={c} characters={live.characters} content={content} />

        <section className="kb-paper">
          <h2>Note</h2>
          {canEdit ? <BlurArea rows={4} value={s.note ?? ''} onCommit={v => patchData({ note: v })} placeholder="Indizi, nomi, promesse fatte" /> : <p className="pre">{s.note || '—'}</p>}
        </section>

        <section>
          <h2>I tuoi tiri</h2>
          <KbRollLog rolls={myRolls} limit={12} />
        </section>
      </main>

      {canEdit && (
        <button className="fab kb-fab" onClick={() => setRollOpen({ stat: null, magic: false })} aria-label="Fai una prova">
          <DieShape sides={20} size={30} label={false} /><span>Tira</span>
        </button>
      )}
      <KbRollSheet open={!!rollOpen} onClose={() => setRollOpen(null)} sheet={s} preset={rollOpen?.stat} magicPreset={rollOpen?.magic} onRoll={doRoll} busy={rolling.busy} content={content} />
      {editing && <KbEditSheet c={c} s={s} content={content} onClose={() => setEditing(false)} patch={patch}
        onDelete={async () => { await be.deleteCharacter(c.id); location.hash = back }} />}
    </div>
  )
}

function Field({ title, value, canEdit, onCommit, ph }: { title: string; value?: string; canEdit: boolean; onCommit: (v: string) => void; ph?: string }) {
  return (
    <section className="kb-paper">
      <h2>{title}</h2>
      {canEdit ? <BlurArea rows={2} value={value ?? ''} onCommit={onCommit} aria-label={title} placeholder={ph} /> : <p className="pre">{value || '—'}</p>}
    </section>
  )
}

/** I legami: cosa hanno detto gli altri di questo personaggio, e lui di loro. */
function Bonds({ campaignId, c, characters, content }: { campaignId: string; c: Character; characters: Character[]; content: KbContent | null }) {
  const { items } = useKobEntries(campaignId)
  const rels = items.filter(e => e.kind === 'rel' && (e.data.to === c.id || e.data.from === c.id))
  if (!rels.length) return null
  const nameOf = (id: unknown) => characters.find(x => x.id === id)?.name ?? '—'
  return (
    <section className="kb-paper kb-bonds">
      <h2>Legami</h2>
      <ul>
        {rels.map(r => {
          const q = content?.questions[r.data.list as RelList]?.[(r.data.n as number) - 1]
          const out = r.data.from === c.id
          return (
            <li key={r.id} className={`l-${r.data.list}`}>
              <small>{out ? `Su ${nameOf(r.data.to)}` : `${nameOf(r.data.from)} su di te`} · {REL_LIST[r.data.list as RelList]}{q ? `: ${q}` : ''}</small>
              <p>{r.text}</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function KbEditSheet({ c, s, content, onClose, patch, onDelete }: { c: Character; s: KbSheet; content: KbContent | null; onClose: () => void; patch: (p: Partial<Character>) => void; onDelete: () => Promise<void> }) {
  const { be } = useApp()
  const [name, setName] = useState(c.name)
  const [d, setD] = useState<KbSheet>(() => structuredClone(s))
  const [confirmDel, setConfirmDel] = useState(false)
  const up = useAsync()
  const del = useAsync()
  const set = (p: Partial<KbSheet>) => setD(x => ({ ...x, ...p }))
  async function pickPortrait(blob: Blob) {
    const url = await up.run(() => be.uploadPortrait(c.campaign_id, c.id, blob))
    if (!url) return
    const old = d.portrait_url
    setD(x => ({ ...x, portrait_url: url }))
    patch({ data: { ...(c.data as object), portrait_url: url } as Character['data'] })
    if (old) be.deletePortrait(old).catch(() => {})
  }
  return (
    <Sheet open onClose={onClose} title="Modifica personaggio" wide>
      <p className="field-title">Ritratto</p>
      <PortraitPicker current={d.portrait_url} name={name} accent={d.accent} accent2={d.accent2} busy={up.busy} onPick={pickPortrait}
        onRemove={() => { setD(x => ({ ...x, portrait_url: undefined })); patch({ data: { ...(c.data as object), portrait_url: undefined } as Character['data'] }) }} />
      <ErrorLine error={up.error} />
      <div className="two-col">
        <label className="field"><span>Nome completo</span><input value={name} maxLength={60} onChange={e => setName(e.target.value)} /></label>
        <label className="field"><span>Pronomi</span><input value={d.pronomi ?? ''} onChange={e => set({ pronomi: e.target.value })} /></label>
      </div>
      <p className="field-title">Dadi delle caratteristiche</p>
      <DiceAssign dice={d.dice} onChange={dice => set({ dice })} />
      <p className="field-title">Grado</p>
      <GradePick value={d.grado} allowed={null} onChange={g => set({ grado: g, pregi: [...d.pregi.filter(p => !p.free), ...[gradeTrait(g, d.pregi.find(p => p.free)?.detail as Stat | undefined)].filter(Boolean) as KbSheet['pregi']] })} />
      <p className="field-title">Pregi e difetti</p>
      <TraitsPick content={content} type={null} d={d} set={set} />
      <p className="field-title">Bacchetta e scopa</p>
      <WandBroom content={content} d={d} set={set} />
      <p className="field-title">Colori</p>
      <AccentPicker accent={d.accent ?? ''} accent2={d.accent2} onChange={(accent, accent2) => set({ accent, accent2 })} />
      <button className="btn btn-primary btn-block" onClick={() => { patch({ name: name.trim() || c.name, data: { ...(c.data as object), ...d } as Character['data'] }); onClose() }}>Salva</button>
      <hr />
      {!confirmDel
        ? <button className="btn btn-danger" onClick={() => setConfirmDel(true)}>Elimina il personaggio</button>
        : <div className="confirm-row"><p>Eliminare {c.name}?</p><button className="btn btn-danger" disabled={del.busy} onClick={() => del.run(onDelete)}>Sì, elimina</button><button className="btn btn-ghost" onClick={() => setConfirmDel(false)}>No</button></div>}
    </Sheet>
  )
}

/* =================================================================== pezzi della creazione */

/** Ogni dado si usa una volta: scegliendone uno già preso, i due si scambiano. */
function DiceAssign({ dice, onChange }: { dice: KbSheet['dice']; onChange: (d: KbSheet['dice']) => void }) {
  function pick(stat: Stat, die: Die) {
    const next = { ...dice }
    const other = (Object.keys(next) as Stat[]).find(k => next[k] === die && k !== stat)
    if (other) { if (next[stat]) next[other] = next[stat]; else delete next[other] }
    next[stat] = die
    onChange(next)
  }
  return (
    <div className="kb-assign" role="table" aria-label="Dadi per caratteristica">
      <div className="kb-assign-row head" role="row"><span role="columnheader" />{DICE.map(d => <span key={d} role="columnheader">d{d}</span>)}</div>
      {STATS.map(st => (
        <div key={st.id} className="kb-assign-row" role="row">
          <span role="rowheader">{st.name}</span>
          {DICE.map(d => (
            <button key={d} type="button" role="cell" aria-pressed={dice[st.id] === d} aria-label={`${st.name} d${d}`} className={dice[st.id] === d ? 'sel' : ''} onClick={() => pick(st.id, d)}>
              {dice[st.id] === d ? <DieShape sides={d} size={26} /> : <i />}
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

function GradePick({ value, allowed, onChange }: { value?: Grado; allowed: Grado[] | null; onChange: (g: Grado) => void }) {
  return (
    <div className="kb-grades">
      {GRADI.map(g => {
        const ok = !allowed || allowed.includes(g.id)
        return (
          <button key={g.id} type="button" className={`kb-grade ${value === g.id ? 'sel' : ''}`} aria-pressed={value === g.id} disabled={!ok} onClick={() => onChange(g.id)}>
            <b>{g.name}</b><small>{g.age}</small><span>{g.freeNote}</span>
            {!ok && <em>Non previsto per questo tipo</em>}
          </button>
        )
      })}
    </div>
  )
}

function TraitsPick({ content, type, d, set }: { content: KbContent | null; type: KbType | null; d: KbSheet; set: (p: Partial<KbSheet>) => void }) {
  const [all, setAll] = useState(!type)
  const [allFlaws, setAllFlaws] = useState(!type)
  const free = d.pregi.filter(p => p.free)
  const chosen = d.pregi.filter(p => !p.free)
  const traitNames = useMemo(() => (all || !type ? (content?.traits.map(t => t.name) ?? []) : type.traits), [all, type, content])
  const flawNames = allFlaws || !type ? (content?.flaws ?? []) : type.flaws
  const toggle = (name: string) => {
    const on = chosen.some(p => p.name === name)
    if (on) set({ pregi: [...free, ...chosen.filter(p => p.name !== name)] })
    else if (chosen.length < 2) set({ pregi: [...free, ...chosen, { name }] })
  }
  const setDetail = (name: string, detail: string) => set({ pregi: d.pregi.map(p => (p.name === name ? { ...p, detail } : p)) })
  return (
    <>
      {free.map(p => (
        <div key={p.name} className="kb-free">
          <b>{p.name}</b> <small>gratis dal grado</small>
          {traitNeeds(p.name) === 'stat' && <StatChips value={p.detail as Stat | undefined} onChange={v => setDetail(p.name, v)} />}
          <p className="hint">{traitText(content, p.name)}</p>
        </div>
      ))}
      <p className="kb-counter">Pregi scelti: <b>{chosen.length}</b> di 2 {type && <button type="button" className="btn-link" onClick={() => setAll(!all)}>{all ? 'Solo quelli del tipo' : 'Mostra tutti'}</button>}</p>
      <div className="kb-trait-pick">
        {traitNames.map(n => {
          const on = chosen.some(p => p.name === n)
          const p = chosen.find(x => x.name === n)
          return (
            <div key={n} className={`kb-trait-opt ${on ? 'on' : ''}`}>
              <button type="button" aria-pressed={on} disabled={!on && chosen.length >= 2} onClick={() => toggle(n)}>
                <b>{n}</b><span>{traitText(content, n)}</span>
              </button>
              {on && traitNeeds(n) === 'stat' && <StatChips value={p?.detail as Stat | undefined} onChange={v => setDetail(n, v)} />}
              {on && traitNeeds(n) === 'text' && <input className="kb-trait-detail" value={p?.detail ?? ''} onChange={e => setDetail(n, e.target.value)} placeholder="Quale abilità? Es. ricerche in biblioteca" />}
            </div>
          )
        })}
      </div>
      <p className="kb-counter">Difetti: <b>{d.difetti.length}</b> di 2 {type && <button type="button" className="btn-link" onClick={() => setAllFlaws(!allFlaws)}>{allFlaws ? 'Solo quelli del tipo' : 'Mostra tutti'}</button>}</p>
      <div className="kb-chips">
        {flawNames.map(f => {
          const on = d.difetti.includes(f)
          return <button key={f} type="button" className={`chip ${on ? 'sel' : ''}`} aria-pressed={on} disabled={!on && d.difetti.length >= 2} onClick={() => set({ difetti: on ? d.difetti.filter(x => x !== f) : [...d.difetti, f] })}>{f}</button>
        })}
      </div>
    </>
  )
}

function StatChips({ value, onChange, exclude }: { value?: Stat; onChange: (s: Stat) => void; exclude?: Stat }) {
  return (
    <div className="kb-chips">
      {STATS.map(s => <button key={s.id} type="button" className={`chip ${value === s.id ? 'sel' : ''}`} aria-pressed={value === s.id} disabled={s.id === exclude} onClick={() => onChange(s.id)}>{s.name}</button>)}
    </div>
  )
}

function WandBroom({ content, d, set }: { content: KbContent | null; d: KbSheet; set: (p: Partial<KbSheet>) => void }) {
  const w = d.bacchetta ?? {}
  const setW = (p: Partial<NonNullable<KbSheet['bacchetta']>>) => set({ bacchetta: { ...w, ...p } })
  return (
    <>
      <div className="kb-wand">
        <div>
          <p className="kb-wand-k">Legno <small>+1 a un tipo di magia</small></p>
          <StatChips value={w.legnoStat} onChange={st => setW({ legnoStat: st, legno: content?.woods[st]?.includes(w.legno ?? '') ? w.legno : content?.woods[st]?.[0] ?? w.legno })} />
          {w.legnoStat && (
            <div className="kb-chips small">
              {(content?.woods[w.legnoStat] ?? []).map(x => <button key={x} type="button" className={`chip ${w.legno === x ? 'sel' : ''}`} onClick={() => setW({ legno: x })}>{x}</button>)}
              <input value={(content?.woods[w.legnoStat] ?? []).includes(w.legno ?? '') ? '' : w.legno ?? ''} onChange={e => setW({ legno: e.target.value })} placeholder="o un altro legno" aria-label="Legno" />
            </div>
          )}
        </div>
        <div>
          <p className="kb-wand-k">Nucleo <small>+1 a un altro tipo</small></p>
          <StatChips value={w.nucleoStat} exclude={w.legnoStat} onChange={st => setW({ nucleoStat: st, nucleo: content?.cores[st]?.[0] ?? w.nucleo })} />
          {w.nucleoStat && (
            <div className="kb-chips small">
              {(content?.cores[w.nucleoStat] ?? []).map(x => <button key={x} type="button" className={`chip ${w.nucleo === x ? 'sel' : ''}`} onClick={() => setW({ nucleo: x })}>{x}</button>)}
              <input value={(content?.cores[w.nucleoStat] ?? []).includes(w.nucleo ?? '') ? '' : w.nucleo ?? ''} onChange={e => setW({ nucleo: e.target.value })} placeholder="o quello che vuoi" aria-label="Nucleo" />
            </div>
          )}
        </div>
      </div>
      <p className="kb-wand-k">Scopa <small>il vantaggio vale solo in sella</small></p>
      <div className="kb-brooms">
        {(content?.brooms ?? []).map(b => (
          <button key={b.id} type="button" className={`kb-broom ${d.scopa?.marca === b.name ? 'sel' : ''}`} aria-pressed={d.scopa?.marca === b.name} onClick={() => set({ scopa: { ...d.scopa, marca: b.name } })}>
            <b>{b.name}</b><small>{b.pilot}</small><span>{b.text}</span>
          </button>
        ))}
      </div>
      <label className="field"><span>Come l’hai avuta</span><input value={d.scopa?.aspetto ?? ''} onChange={e => set({ scopa: { ...d.scopa, aspetto: e.target.value } })} placeholder="Un regalo della nonna per il decimo compleanno" /></label>
    </>
  )
}

/* =================================================================== creazione */

const STEPS = ['Tipo', 'Grado', 'Pregi e difetti', 'Chi sei', 'Bacchetta e scopa', 'Ultimi ritocchi'] as const
const HELP: Record<(typeof STEPS)[number], string> = {
  Tipo: 'Il tipo decide i dadi delle sei caratteristiche: d20 dove sei straordinario, d4 dove sei un disastro. Scegli quello che ti incuriosisce di più, oppure costruiscilo da zero.',
  Grado: 'Quanti anni hai e cosa fai a scuola. Ogni grado dà +1 a due caratteristiche e un pregio gratis.',
  'Pregi e difetti': 'Due pregi (vantaggi nelle regole) e due difetti (come interpretarlo). Quelli del tuo tipo sono in evidenza.',
  'Chi sei': 'Per ora basta il nome proprio: presentandovi potreste scoprire di essere parenti.',
  'Bacchetta e scopa': 'Legno e nucleo danno +1 a due tipi di magia diversi. La scopa dà un vantaggio quando ci sei sopra.',
  'Ultimi ritocchi': 'Si completano di solito dopo le domande sulle relazioni, nella scheda Scuola: puoi lasciarli anche vuoti e scriverli più tardi.',
}

export function KbWizardPage({ campaignId }: { campaignId: string }) {
  const { be } = useApp()
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [d, setD] = useState<KbSheet>({ game: 'kob', dice: {}, pregi: [], difetti: [], tokens: 3, risposte: ['', ''] })
  const [scratch, setScratch] = useState(false)
  const [portrait, setPortrait] = useState<{ blob: Blob; url: string } | null>(null)
  const save = useAsync()
  const content = useKbContent(be)
  useEffect(() => { be.getCampaign(campaignId).then(setCampaign).catch(() => {}) }, [be, campaignId])
  const draft = useDraft(be, campaignId, 'kob', { step, name, d, scratch }, name, x => { setD(y => ({ ...y, ...x.d })); setName(x.name ?? ''); setStep(x.step ?? 0); setScratch(!!x.scratch) })
  useEffect(() => { document.querySelector('.steps li.cur')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }, [step])
  const set = (p: Partial<KbSheet>) => setD(x => ({ ...x, ...p }))
  const type = content?.types.find(t => t.name === d.tipo) ?? null
  const free = d.pregi.find(p => p.free)
  const chosen = d.pregi.filter(p => !p.free)
  const valid = [
    Object.keys(d.dice).length === 6 && (scratch || !!d.tipo),
    !!d.grado && (!free || traitNeeds(free.name) !== 'stat' || !!free.detail),
    chosen.length === 2 && chosen.every(p => !traitNeeds(p.name) || !!p.detail?.trim()) && d.difetti.length === 2,
    !!name.trim(),
    true,
    true,
  ]
  async function create() {
    const c = await save.run(() => be.createCharacter({
      campaign_id: campaignId, name: name.trim(), level: 1, hp_max: 6, hp_marked: 0, stress_max: 6, stress_marked: 0, hope: 2, armor_max: 0, armor_marked: 0,
      data: d as unknown as Character['data'],
    }))
    if (!c) return
    draft.finish()
    if (portrait) {
      try { const url = await be.uploadPortrait(campaignId, c.id, portrait.blob); await be.updateCharacter(c.id, { data: { ...(c.data as object), portrait_url: url } as Character['data'] }) } catch { /* si aggiunge dopo */ }
    }
    go(`/pg/${c.id}`)
  }
  if (!campaign || !draft.ready) return <div className="center-screen"><Spinner /></div>
  const label = STEPS[step]
  const last = step === STEPS.length - 1

  return (
    <>
      <TopBar game="kob" title="Nuovo personaggio" back={`#/c/${campaignId}`} />
      <main className="page wizard kb-wizard">
        <ol className="steps" aria-label="Passaggi">
          {STEPS.map((x, i) => (
            <li key={x} className={`${i === step ? 'cur' : ''} ${valid[i] ? 'ok' : ''}`}>
              <button type="button" disabled={i > 0 && !valid.slice(0, i).every(Boolean)} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
                <span className="step-n">{i + 1}</span><span className="step-l">{x}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="wizard-body">
          <p className="wizard-help">{HELP[label]}</p>

          {step === 0 && (
            <>
              {content && content.types.length === 0 && <p className="notice">I tipi del manuale non sono ancora caricati: costruisci il personaggio da zero.</p>}
              <div className="kb-types">
                {content?.types.map(t => {
                  const top = (Object.keys(t.dice) as Stat[]).find(k => t.dice[k] === 20)!
                  const low = (Object.keys(t.dice) as Stat[]).find(k => t.dice[k] === 4)!
                  const sel = !scratch && d.tipo === t.name
                  return (
                    <button key={t.id} type="button" className={`kb-type ${sel ? 'sel' : ''}`} aria-pressed={sel}
                      onClick={() => { setScratch(false); set({ tipo: t.name, dice: { ...t.dice }, grado: t.grades.includes(d.grado as Grado) ? d.grado : t.grades.length === 1 ? t.grades[0] : undefined, pregi: d.pregi.filter(p => p.free), difetti: [] }) }}>
                      <b>{t.name}</b>
                      <span className="kb-type-dice"><DieShape sides={20} size={22} /> {statName(top)} <DieShape sides={4} size={22} /> {statName(low)}</span>
                      <small>{t.grades.map(g => grado(g)?.name.replace('Grado ', '')).join(', ')}</small>
                    </button>
                  )
                })}
                <button type="button" className={`kb-type scratch ${scratch ? 'sel' : ''}`} aria-pressed={scratch} onClick={() => { setScratch(true); set({ tipo: undefined, dice: {} }) }}>
                  <b>Da zero</b><span>Distribuisci tu i sei dadi</span><small>Ci vuole qualche minuto in più</small>
                </button>
              </div>
              {(scratch || type) && (
                <>
                  <p className="field-title">{scratch ? 'Assegna i dadi: comincia dal d20 e dal d4' : `I dadi di ${type!.name}`}</p>
                  {scratch ? <DiceAssign dice={d.dice} onChange={dice => set({ dice })} /> : (
                    <div className="kb-stats static">
                      {STATS.map(st => <div key={st.id} className="kb-stat"><DieShape sides={d.dice[st.id]!} size={40} /><b>{st.name}</b><small>{DIE_WORD[d.dice[st.id]!]}</small></div>)}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {step === 1 && (
            <>
              <GradePick value={d.grado} allowed={type?.grades ?? null} onChange={g => set({ grado: g, pregi: [...chosen, ...[gradeTrait(g, free?.detail as Stat | undefined)].filter(Boolean) as KbSheet['pregi']] })} />
              {free && traitNeeds(free.name) === 'stat' && (
                <>
                  <p className="field-title">{free.name.replace('…', '')}: quale tipo di magia?</p>
                  <StatChips value={free.detail as Stat | undefined} onChange={st => set({ pregi: d.pregi.map(p => (p.free ? { ...p, detail: st } : p)) })} />
                </>
              )}
              {d.grado && <p className="hint">{d.grado === 'universitario' ? 'Scrivi la lezione che preferisci insegnare e il tuo studente migliore (o un’amicizia nata fuori dall’aula).' : 'Scrivi la tua lezione preferita e chi la insegna: lo racconterai agli altri.'}</p>}
              {d.grado && (
                <div className="two-col">
                  <label className="field"><span>Lezione</span><input value={d.lezione ?? ''} onChange={e => set({ lezione: e.target.value })} placeholder={content?.lessons[0]?.name ?? 'Pozioni'} list="kb-lessons" /></label>
                  <label className="field"><span>{d.grado === 'universitario' ? 'Studente migliore' : 'Professore'}</span><input value={d.persona ?? ''} onChange={e => set({ persona: e.target.value })} placeholder="Prof. Saucer" /></label>
                  <datalist id="kb-lessons">{content?.lessons.map(l => <option key={l.id} value={l.name} />)}</datalist>
                </div>
              )}
            </>
          )}

          {step === 2 && <TraitsPick content={content} type={scratch ? null : type} d={d} set={set} />}

          {step === 3 && (
            <>
              <div className="two-col">
                <label className="field"><span>Nome</span><input value={name} maxLength={60} autoFocus onChange={e => setName(e.target.value)} placeholder="Bianca" /></label>
                <label className="field"><span>Pronomi</span><input value={d.pronomi ?? ''} onChange={e => set({ pronomi: e.target.value })} placeholder="lei/sua" /></label>
              </div>
              <div className="two-col">
                <label className="field"><span>Età</span><input value={d.eta ?? ''} inputMode="numeric" onChange={e => set({ eta: e.target.value })} placeholder="13" /></label>
                <label className="field"><span>Famiglio</span><input value={d.famiglio ?? ''} onChange={e => set({ famiglio: e.target.value })} placeholder="Briciola, una civetta che odia la pioggia" /></label>
              </div>
              <label className="field"><span>Descrizione</span><textarea rows={2} value={d.descrizione ?? ''} onChange={e => set({ descrizione: e.target.value })} placeholder="Come ti vedono gli altri a scuola" /></label>
              <p className="field-title">Ritratto e colori</p>
              <PortraitPicker current={portrait?.url} name={name} accent={d.accent} accent2={d.accent2} onPick={(blob, url) => setPortrait({ blob, url })} onRemove={() => setPortrait(null)} />
              <AccentPicker accent={d.accent ?? ''} accent2={d.accent2} onChange={(accent, accent2) => set({ accent, accent2 })} />
            </>
          )}

          {step === 4 && <WandBroom content={content} d={d} set={set} />}

          {step === 5 && (
            <>
              <label className="field"><span>Motivazione</span><textarea rows={2} value={d.motivazione ?? ''} onChange={e => set({ motivazione: e.target.value })} placeholder="Imparare tutto. Oppure: che nessuno scopra che la mia famiglia è in rovina." /></label>
              <label className="field"><span>Di cosa hai paura</span><input value={d.paura ?? ''} onChange={e => set({ paura: e.target.value })} placeholder="Il buio della biblioteca, deludere mia madre" /></label>
              <label className="field"><span>Nella borsa</span><textarea rows={2} value={d.borsa ?? ''} onChange={e => set({ borsa: e.target.value })} placeholder="Gessetti, una pozione per il raffreddore, il cognome di famiglia" /></label>
              {type && type.questions.map((q, i) => (
                <label key={i} className="field"><span>{q}</span><textarea rows={2} value={d.risposte?.[i] ?? ''} onChange={e => { const r = [...(d.risposte ?? ['', ''])]; r[i] = e.target.value; set({ risposte: r }) }} /></label>
              ))}
              <p className="hint">Inizi con 3 Segnalini Avversità.</p>
            </>
          )}

          <ErrorLine error={save.error} />
          <div className="wizard-nav">
            {step > 0 && <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>Indietro</button>}
            {last
              ? <button className="btn btn-primary" disabled={!valid.slice(0, 4).every(Boolean) || save.busy} onClick={create}>Crea il personaggio</button>
              : <button className="btn btn-primary" disabled={!valid[step]} onClick={() => setStep(step + 1)}>Avanti: {STEPS[step + 1]}</button>}
          </div>
        </div>
      </main>
    </>
  )
}
