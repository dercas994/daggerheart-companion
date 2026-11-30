import { useEffect, useState } from 'react'
import { useApp } from '../App'
import type { Character, Homebrew } from '../lib/types'
import { armorScore } from '../lib/rules'
import { ErrorLine, Spinner, useAsync, useToast } from './ui'
import { HbAddButtons, homebrewStats, HomebrewEditor, KIND_LABEL, newId } from './Homebrew'

/**
 * Compendio homebrew della campagna: il master crea armi, armature, oggetti e capacità
 * e li assegna ai personaggi. Le copie sulle schede si aggiornano quando modifica l'originale.
 */
export function CompendiumTab({ campaignId, characters, patchCharacter }: {
  campaignId: string; characters: Character[]; patchCharacter: (id: string, p: Partial<Character>) => Promise<unknown>
}) {
  const { be } = useApp()
  const toast = useToast()
  const [list, setList] = useState<Homebrew[] | null>(null)
  const [editing, setEditing] = useState<Homebrew | null>(null)
  const [assigning, setAssigning] = useState<string | null>(null)
  const load = useAsync()
  const job = useAsync()

  useEffect(() => { load.run<Homebrew[]>(() => be.listCampaignHomebrew(campaignId)).then(x => x && setList(x)) }, [be, campaignId])

  const holders = (h: Homebrew) => characters.filter(c => c.data.homebrew?.some(x => x.from === h.id))

  /** Scrive la lista homebrew di un PG ricalcolando l'Armatura (oggetti e capacità possono darne). */
  function writeChar(c: Character, next: Homebrew[]) {
    const nd = { ...c.data, homebrew: next }
    const max = armorScore(nd)
    return patchCharacter(c.id, { data: nd, armor_max: max, armor_marked: Math.min(c.armor_marked, max) })
  }

  async function save(h: Homebrew) {
    const saved = await job.run<Homebrew>(() => be.saveCampaignHomebrew(campaignId, h))
    if (!saved) return
    setList(l => (l?.some(x => x.id === saved.id) ? l.map(x => (x.id === saved.id ? saved : x)) : [...(l ?? []), saved]))
    setEditing(null)
    // aggiorno le copie già assegnate, tenendo usi e quantità del giocatore
    const owners = holders(saved)
    if (owners.length) {
      await job.run(() => Promise.all(owners.map(c => writeChar(c, (c.data.homebrew ?? []).map((x): Homebrew => (x.from === saved.id
        ? { ...saved, id: x.id, from: saved.id, used: Math.min(x.used ?? 0, saved.uses ?? 0), quantity: x.quantity ?? saved.quantity }
        : x))))))
      toast({ text: `Aggiornato anche su ${owners.map(c => c.name).join(', ')}` })
    }
  }

  async function remove(h: Homebrew) {
    if (!(await job.run(() => be.deleteCampaignHomebrew(h.id).then(() => true)))) return
    setList(l => l?.filter(x => x.id !== h.id) ?? null)
    setEditing(null)
    if (holders(h).length) toast({ text: 'Le copie già assegnate restano sulle schede: puoi toglierle da lì.' })
  }

  async function assign(h: Homebrew, c: Character) {
    const copy: Homebrew = { ...h, id: newId(), from: h.id, used: 0 }
    if (await job.run(() => writeChar(c, [...(c.data.homebrew ?? []), copy]).then(() => true))) {
      toast({ text: `${h.name} assegnato a ${c.name}`, tone: 'hope' })
      setAssigning(null)
    }
  }

  return (
    <section className="compendium">
      <div className="section-head">
        <h2>Homebrew della campagna</h2>
        <HbAddButtons kinds={['weapon', 'armor', 'item', 'ability']} onAdd={setEditing} />
      </div>
      <p className="hint">Crea qui armi, armature, oggetti e capacità, poi assegnali ai personaggi. I giocatori li possono usare ed equipaggiare, ma non modificare.</p>
      {load.busy && !list && <Spinner />}
      <ErrorLine error={load.error ?? job.error} />
      {list?.length === 0 && <p className="empty">Ancora nessun elemento homebrew.</p>}
      <div className="hb-list">
        {list?.map(h => {
          const has = holders(h)
          return (
            <article key={h.id} className={`hb-item kind-${h.kind}`}>
              <header>
                <span className="hb-kind">{KIND_LABEL[h.kind]}</span>
                <b className="hb-name">{h.name}</b>
              </header>
              {homebrewStats(h) && <p className="hb-stats">{homebrewStats(h)}</p>}
              {h.text && <details className="hb-more"><summary>Dettagli</summary><p className="hb-text">{h.text}</p></details>}
              {has.length > 0 && <p className="hint">Ce l’hanno: {has.map(c => c.name).join(', ')}</p>}
              <div className="hb-actions">
                <button className="btn btn-hope small" onClick={() => setAssigning(assigning === h.id ? null : h.id)}>Assegna</button>
                <button className="btn btn-ghost small" onClick={() => setEditing(h)}>Modifica</button>
              </div>
              {assigning === h.id && (
                <div className="hb-comp-assign">
                  {characters.length === 0 && <span className="hint">Nessun personaggio nella campagna.</span>}
                  {characters.map(c => (
                    <button key={c.id} className="chip" disabled={job.busy} onClick={() => assign(h, c)}><span>{c.name}</span></button>
                  ))}
                </div>
              )}
            </article>
          )
        })}
      </div>
      {editing && <HomebrewEditor item={editing} onClose={() => setEditing(null)} onSave={save}
        onDelete={list?.some(x => x.id === editing.id) ? () => remove(editing) : undefined} />}
    </section>
  )
}
