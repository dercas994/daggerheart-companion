// @ts-nocheck
// Dati di partenza della demo: un tavolo di Daggerheart già avviato, così chi la
// prova vede subito com'è l'app.
import { PRIVACY_VERSION } from '../privacy'

const uid = () => crypto.randomUUID()
const traits = (a, s, f, i, p, k) => ({ agility: a, strength: s, finesse: f, instinct: i, presence: p, knowledge: k })

export function demoSeed() {
  const now = Date.now()
  const iso = (minAgo = 0) => new Date(now - minAgo * 60000).toISOString()
  const me = uid(), giulia = uid(), marco = uid(), sara = uid()
  const users = [
    { id: me, email: 'ospite@demo', pw: '', display_name: 'Ospite', privacy_version: PRIVACY_VERSION },
    { id: giulia, email: 'giulia@demo', pw: '', display_name: 'Giulia', privacy_version: PRIVACY_VERSION },
    { id: marco, email: 'marco@demo', pw: '', display_name: 'Marco', privacy_version: PRIVACY_VERSION },
    { id: sara, email: 'sara@demo', pw: '', display_name: 'Sara', privacy_version: PRIVACY_VERSION },
  ]
  const camp = { id: uid(), name: 'Le Ceneri di Haven', description: 'La città di Haven brucia da tre notti. Qualcuno ha risvegliato il fuoco sotto le colline, e i suoi servi cercano qualcosa tra le macerie.', gm_id: me, invite_code: 'DEM-001', fear: 4, created_at: iso(3000), game: 'daggerheart', theme: '' }
  const members = [
    { campaign_id: camp.id, user_id: me, role: 'gm' },
    { campaign_id: camp.id, user_id: giulia, role: 'player' },
    { campaign_id: camp.id, user_id: marco, role: 'player' },
    { campaign_id: camp.id, user_id: sara, role: 'player' },
  ]
  const ch = (owner, name, level, cls, sub, anc, com, tr, weapon, armor, cards, accent, accent2, hp, hpm, stress, hope, armorMax, extra = {}) => ({
    id: uid(), campaign_id: camp.id, owner_id: owner, name, level, hp_max: hp, hp_marked: hpm, stress_max: 6, stress_marked: stress, hope, armor_max: armorMax, armor_marked: 0, created_at: iso(2900),
    data: {
      pronouns: '', class_id: cls, subclass_id: sub, subclass_tier: 'foundation', ancestry_id: anc, community_id: com, traits: tr, marked_traits: [], evasion_bonus: 0, threshold_bonus: 0, proficiency: level >= 2 ? 2 : 1,
      experiences: [{ name: 'Viaggiatore instancabile', bonus: 2 }, { name: 'Leggere le persone', bonus: 2 }], primary_weapon_id: weapon, secondary_weapon_id: '', armor_id: armor, inventory_weapon_ids: [],
      inventory: 'Una torcia, 15 metri di corda, provviste di base', gold: { handfuls: 3, bags: 0, chests: 0 }, loadout: cards, vault: [], conditions: [],
      description: '', background: '', connections: '', notes: '', accent, accent2, advancements: [], ...extra,
    },
  })
  const characters = [
    ch(giulia, 'Lyra Vensa', 3, 'bard', 'troubadour', 'elf', 'loreborne', traits(0, -1, 1, 0, 2, 1), 'rapier', 'gambeson-armor', ['grace-inspirational-words', 'codex-book-of-ava'], '#E05A47', '#3FA7D6', 5, 1, 2, 4, 3),
    ch(marco, 'Brok Pietrafonda', 4, 'guardian', 'stalwart', 'dwarf', 'ridgeborne', traits(0, 2, -1, 1, 0, 1), 'battleaxe', 'chainmail-armor', ['valor-i-am-your-shield', 'blade-get-back-up'], '#7DB65A', '#E9B949', 7, 3, 1, 2, 5),
    ch(sara, 'Sera Lunafoglia', 6, 'wizard', 'school-of-war', 'faerie', 'highborne', traits(1, -1, 0, 0, 1, 2), 'wand', 'mage-robes', ['codex-book-of-illiat', 'splendor-bolt-beacon'], '#C9579A', '#E9B949', 5, 0, 3, 5, 2),
  ]
  const rolls = [
    { id: uid(), campaign_id: camp.id, character_id: characters[1].id, user_id: marco, roller_name: 'Brok Pietrafonda', label: 'Forza', hope_die: 9, fear_die: 4, adv_die: 0, modifier: 2, total: 15, outcome: 'hope', kind: 'duality', created_at: iso(30) },
    { id: uid(), campaign_id: camp.id, character_id: characters[0].id, user_id: giulia, roller_name: 'Lyra Vensa', label: 'Presenza', hope_die: 3, fear_die: 10, adv_die: 0, modifier: 2, total: 15, outcome: 'fear', kind: 'duality', created_at: iso(22) },
    { id: uid(), campaign_id: camp.id, character_id: characters[2].id, user_id: sara, roller_name: 'Sera Lunafoglia', label: 'Conoscenza', hope_die: 7, fear_die: 7, adv_die: 0, modifier: 2, total: 16, outcome: 'crit', kind: 'duality', created_at: iso(12) },
  ]
  const countdowns = [{ id: uid(), campaign_id: camp.id, name: 'Il crollo del ponte', note: 'Quando arriva a zero, il ponte sul fiume cede.', max: 6, value: 4, kind: 'consequence', visible: true, auto_tick: true, loop: false, sort: 0, created_at: iso(60), updated_at: iso(60) }]
  const encounters = [{
    id: uid(), campaign_id: camp.id, name: 'Imboscata al ponte', active: true, stage: 'pronto', start_fear: 3, created_at: iso(200), updated_at: iso(200), notes: 'I banditi aspettano sotto il ponte. Se il gruppo arriva di notte, hanno svantaggio a vederli.',
    units: [
      { uid: uid(), adv: 'jagged-knife-bandit', name: 'Bandito dei Coltelli Seghettati 1', hp: 0, stress: 0, defeated: false },
      { uid: uid(), adv: 'jagged-knife-bandit', name: 'Bandito dei Coltelli Seghettati 2', hp: 0, stress: 0, defeated: false },
      { uid: uid(), adv: 'jagged-knife-hexer', name: 'Stregone dei Coltelli Seghettati', hp: 0, stress: 0, defeated: false },
    ],
    environments: [], loot: [],
  }]
  const notes = [
    { id: uid(), campaign_id: camp.id, kind: 'png', title: 'Mastro Orsolo, il locandiere', body: 'Gestisce l’Oca Ubriaca. Sa chi ha appiccato il primo incendio, ma ha paura di parlare.\nFrase tipica: “Qui non si fanno domande, si beve.”', pinned: true, created_at: iso(500), updated_at: iso(500) },
    { id: uid(), campaign_id: camp.id, kind: 'trama', title: 'Il fuoco sotto le colline', body: 'Un culto vuole risvegliare l’antico drago di brace. Gli incendi servono a coprire gli scavi.', pinned: false, created_at: iso(480), updated_at: iso(480) },
  ]
  const recaps = [{ id: uid(), campaign_id: camp.id, author_id: me, number: 1, title: 'Fumo all’orizzonte', played_on: new Date(now - 7 * 864e5).toISOString().slice(0, 10), body: 'Il gruppo arriva a Haven mentre la città brucia. Lyra convince le guardie a lasciarli entrare, Brok salva una famiglia dalle macerie e Sera trova un simbolo inciso nella cenere.', created_at: iso(8000), updated_at: iso(8000) }]
  const pnotes = [{ id: uid(), campaign_id: camp.id, user_id: giulia, kind: 'indizio', title: 'Il simbolo nella cenere', body: 'Un cerchio spezzato con tre fiamme. Sera dice di averlo già visto in un libro della biblioteca di Haven.\nChiedere a Mastro Orsolo se lo conosce.', shared: true, created_at: iso(400), updated_at: iso(400) }]
  const nextSat = new Date(now); nextSat.setDate(nextSat.getDate() + ((6 - nextSat.getDay() + 7) % 7 || 7)); nextSat.setHours(21, 0, 0, 0)
  const nextFri = new Date(nextSat); nextFri.setDate(nextSat.getDate() - 1)
  const s1 = uid(), s2 = uid()
  const sessions = [
    { id: s1, campaign_id: camp.id, starts_at: nextFri.toISOString(), confirmed: false, note: '', created_at: iso(100) },
    { id: s2, campaign_id: camp.id, starts_at: nextSat.toISOString(), confirmed: false, note: '', created_at: iso(100) },
  ]
  const svotes = [
    { session_id: s1, user_id: giulia, vote: 'si' }, { session_id: s1, user_id: marco, vote: 'no' },
    { session_id: s2, user_id: giulia, vote: 'si' }, { session_id: s2, user_id: marco, vote: 'si' }, { session_id: s2, user_id: sara, vote: 'forse' },
  ]
  const notifs = [
    { id: uid(), user_id: me, campaign_id: camp.id, kind: 'voto', title: 'Sara forse ci sarà', body: 'sabato, alle 21:00', link: '#/c/' + camp.id, created_at: iso(40), read_at: null },
    { id: uid(), user_id: me, campaign_id: camp.id, kind: 'appunto', title: 'Giulia ha condiviso un appunto', body: 'Il simbolo nella cenere', link: '#/c/' + camp.id + '/appunti', created_at: iso(400), read_at: null },
    { id: uid(), user_id: me, campaign_id: camp.id, kind: 'voto', title: 'Marco non ci sarà', body: 'venerdì, alle 21:00', link: '#/c/' + camp.id, created_at: iso(900), read_at: iso(800) },
  ]
  return { me, pnotes, sessions, svotes, notifs, users, campaigns: [camp], members, characters, rolls, countdowns, encounters, notes, recaps, media: [], tags: [] }
}
