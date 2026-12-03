// @ts-nocheck
// Backend della pagina demo: tutto resta nel browser di chi la usa (localStorage),
// niente account e niente dati sul server. Si sincronizza tra le schede aperte
// sullo stesso dispositivo (BroadcastChannel).
import { rollKobLocal } from '../kob'
import type { Backend, Campaign, Character, Member, Roll, User } from '../types'
import { demoSeed } from './demoSeed'
type DB = { users: (User & { pw: string })[]; campaigns: Campaign[]; members: { campaign_id: string; user_id: string; role: 'gm'|'player' }[]; characters: Character[]; rolls: Roll[]; recaps?: any[]; media?: any[]; tags?: any[]; countdowns?: any[]; encounters?: any[]; customAdv?: any[] }
export const DEMO_KEY = 'gcdemo:db'
const K = DEMO_KEY
const load = (): DB => { const raw = localStorage.getItem(K); if (raw) return JSON.parse(raw); const db = demoSeed(); localStorage.setItem(K, JSON.stringify(db)); return db }
const save = (db: DB) => localStorage.setItem(K, JSON.stringify(db))
const bc = new BroadcastChannel('gcdemo')
const local = new EventTarget()
const emit = (msg: any) => { bc.postMessage(msg); local.dispatchEvent(new MessageEvent('m', { data: msg })) }
const uid = () => crypto.randomUUID()
const me = () => { const db = load(); return db.users.find(u => u.id === db.me) || null }
const authCbs: ((u: User|null)=>void)[] = []
const d12 = () => 1 + Math.floor(Math.random() * 12)
export const demoBackend: Backend = {
  mode: 'demo',
  async getUser() { return me() },
  onAuthChange(cb) { authCbs.push(cb); return () => {} },
  async deleteMyAccount() { resetDemo() },
  async setTourSeen(v) { const db: any = load(), u = me()!; const x = db.users.find((y: any) => y.id === u.id); x.tour_seen = Math.max(x.tour_seen ?? 0, v); save(db) },
  async acceptPrivacy(v) { const db: any = load(), u = me()!; const x = db.users.find((y: any) => y.id === u.id); x.privacy_version = v; save(db) },
  async exportMyData() { const db = load(), u = me()!; return { account: u, personaggi: db.characters.filter(c => c.owner_id === u.id) } },
  async listAppInvites() { return (load() as any).invites ?? [] },
  async createAppInvite(note) { const db: any = load(); const i = { code: 'TEST-' + Math.floor(1000 + Math.random()*9000), note, created_at: new Date().toISOString(), used_email: null, used_at: null }; db.invites = [i, ...(db.invites ?? [])]; save(db); return i },
  async demoStatus() { return (load() as any).demo ?? { open: true, epoch: 1 } },
  async setDemo(open, reset) { const db: any = load(); const d = db.demo ?? { open: true, epoch: 1 }; db.demo = { open, epoch: d.epoch + (reset || !open ? 1 : 0) }; save(db); return db.demo },
  async deleteAppInvite(code) { const db: any = load(); db.invites = (db.invites ?? []).filter((i: any) => i.code !== code); save(db) },
  async signUp(email, pw, name, _invite) { const db = load(); if (db.users.some(u => u.email === email)) throw new Error('Esiste già un account con questa email.'); const u = { id: uid(), email, pw, display_name: name, admin: db.users.length === 0, privacy_version: '2026-12-01' }; db.users.push(u); save(db); sessionStorage.setItem('mockuser', u.id); authCbs.forEach(f => f(u)); return { needsConfirm: false } },
  async signIn(email, pw) { const u = load().users.find(x => x.email === email && x.pw === pw); if (!u) throw new Error('Email o password non corrette.'); sessionStorage.setItem('mockuser', u.id); authCbs.forEach(f => f(u)) },
  async changePassword(pw) { const u = me(); if (u) { const db = load(); const x = db.users.find(y => y.id === u.id); x.pw = pw; x.must_change_password = false; save(db) } },
  async requestPasswordReset(_e) { throw new Error('NO_EMAIL') },
  async updateDisplayName(name) { const db = load(); const u = me(); db.users.find(y => y.id === u.id).display_name = name; save(db) },
  async adminListUsers() { return load().users.map(u => ({ id: u.id, display_name: u.display_name, email: u.email, last_sign_in_at: null })) },
  async adminResetPassword(id) { const db = load(); const x = db.users.find(y => y.id === id); const pw = 'temp' + Math.floor(1000 + Math.random() * 8999); x.pw = pw; x.must_change_password = true; save(db); return pw },
  async signOut() { resetDemo() },
  async listMyCampaigns() { const db = load(), u = me()!; return db.members.filter(m => m.user_id === u.id).map(m => ({ ...db.campaigns.find(c => c.id === m.campaign_id)!, role: m.role })).filter(c => c.id) },
  async soloCampaign(game = 'daggerheart') { const db = load(), u = me()!; let c = db.campaigns.find((x: Campaign) => x.solo && x.gm_id === u.id && (x.game ?? 'daggerheart') === game); if (!c) { c = { id: uid(), name: 'Schede personali', description: '', gm_id: u.id, invite_code: 'SOL-' + Math.floor(100 + Math.random()*900), fear: 0, created_at: new Date().toISOString(), solo: true, game }; db.campaigns.push(c); db.members.push({ campaign_id: c.id, user_id: u.id, role: 'gm' }); save(db) } return c },
  async createCampaign(name, description, game = 'daggerheart', oneshot = false) { const db = load(), u = me()!; const c: Campaign = { id: uid(), name, description, gm_id: u.id, invite_code: 'ABC-' + Math.floor(100 + Math.random()*900), fear: 0, created_at: new Date().toISOString(), game, oneshot }; db.campaigns.push(c); db.members.push({ campaign_id: c.id, user_id: u.id, role: 'gm' }); save(db); return c },
  async joinCampaign(code) { const db = load(), u = me()!; const c = db.campaigns.find(x => x.invite_code === code.toUpperCase().trim()); if (!c) throw new Error('Nessuna campagna con questo codice'); if (!db.members.some(m => m.campaign_id === c.id && m.user_id === u.id)) db.members.push({ campaign_id: c.id, user_id: u.id, role: 'player' }); save(db); emit({ t: 'members', cid: c.id }); return c },
  async getCampaign(id) { const c = load().campaigns.find(x => x.id === id); if (!c) throw new Error('Campagna non trovata'); return c },
  async updateCampaign(id, patch) { const db = load(); const c = db.campaigns.find(x => x.id === id)!; Object.assign(c, patch); save(db); emit({ t: 'campaign', cid: id, c }) },
  async leaveCampaign(id) { const k = load().campaigns.find((c: Campaign) => c.id === id)!; const g = k.game ?? 'daggerheart'; let n = 0; const solo = (g === 'daggerheart' || g === 'wildsea') ? await this.soloCampaign(g) : null; const db = load(), u = me()!
    for (const ch of db.characters.filter((c: Character) => c.campaign_id === id && c.owner_id === u.id)) { if (solo) { if (db.characters.filter((c: Character) => c.campaign_id === solo.id).length >= 5) throw new Error('Le tue schede personali sono piene (massimo 5): liberane una prima di lasciare la campagna.'); db.characters.push({ ...ch, id: uid(), campaign_id: solo.id }); n++ } ch.owner_id = k.gm_id }
    db.members = db.members.filter((m: any) => !(m.campaign_id === id && m.user_id === u.id && m.role === 'player')); save(db); return n },
  async removeMember(cid, userId) { const db = load(); const k = db.campaigns.find((c: Campaign) => c.id === cid)!; const moved = db.characters.filter((c: Character) => c.campaign_id === cid && c.owner_id === userId); for (const ch of moved) ch.owner_id = k.gm_id
    db.members = db.members.filter((m: any) => !(m.campaign_id === cid && m.user_id === userId && m.role === 'player')); save(db); emit({ t: 'members', cid }); moved.forEach((c: Character) => emit({ t: 'char', cid, c })); return 0 },
  async pushPublicKey() { return null },
  async savePushSubscription() {},
  async deletePushSubscription() {},
  async listPushDevices() { return [] },
  async getPushOff() { const db: any = load(); return db.pushOff ?? [] },
  async setPushOff(k) { const db: any = load(); db.pushOff = k; save(db) },
  async testPush() { return { sent: 0, devices: 0 } },
  async listDrafts() { const db: any = load(), u = me()!; const now = new Date().toISOString(); return (db.drafts ?? []).filter((d: any) => d.user_id === u.id && d.expires_at > now).map((d: any) => { const k = db.campaigns.find((c: any) => c.id === d.campaign_id); return { ...d, campaign_name: k?.name, solo: k?.solo } }) },
  async getDraft(kid) { const db: any = load(), u = me()!; return (db.drafts ?? []).find((d: any) => d.user_id === u.id && d.campaign_id === kid && d.expires_at > new Date().toISOString()) ?? null },
  async saveDraft(kid, game, name, state) { const db: any = load(), u = me()!; db.drafts = (db.drafts ?? []).filter((d: any) => !(d.user_id === u.id && d.campaign_id === kid)); const now = Date.now(); db.drafts.push({ user_id: u.id, campaign_id: kid, game, name, state, updated_at: new Date(now).toISOString(), expires_at: new Date(now + 7 * 864e5).toISOString() }); save(db) },
  async deleteDraft(kid) { const db: any = load(), u = me()!; db.drafts = (db.drafts ?? []).filter((d: any) => !(d.user_id === u.id && d.campaign_id === kid)); save(db) },
  async assignCharacter(cid, userId) { const db = load(); const ch = db.characters.find((c: Character) => c.id === cid)!; const k = db.campaigns.find((c: Campaign) => c.id === ch.campaign_id)!; const t = userId ?? k.gm_id; if (t !== k.gm_id && db.characters.some((c: Character) => c.campaign_id === k.id && c.owner_id === t && c.id !== cid)) throw new Error('Questo giocatore ha già un personaggio'); ch.owner_id = t; save(db); emit({ t: 'char', cid: k.id, c: ch }); return ch },
  async moveCharacter(cid, kid) { const db = load(), u = me()!; const ch = db.characters.find((c: Character) => c.id === cid)!; if (db.characters.some((c: Character) => c.campaign_id === kid && c.owner_id === u.id)) throw new Error('Hai già un personaggio in questa campagna: puoi averne uno solo.'); ch.campaign_id = kid; save(db); return ch },
  async deleteCampaign(id) { const db = load(); db.campaigns = db.campaigns.filter(c => c.id !== id); save(db) },
  async listMembers(cid) { const db = load(); return db.members.filter(m => m.campaign_id === cid).map(m => ({ ...m, display_name: db.users.find(u => u.id === m.user_id)?.display_name ?? '' })) as Member[] },
  async listCharacters(cid) { return load().characters.filter(c => c.campaign_id === cid) },
  async getCharacter(id) { const c = load().characters.find(x => x.id === id); if (!c) throw new Error('Personaggio non trovato'); return c },
  async createCharacter(c) { const db = load(); const n = { ...c, id: uid(), owner_id: me()!.id } as Character; db.characters.push(n); save(db); emit({ t: 'char', cid: n.campaign_id, c: n }); return n },
  async updateCharacter(id, patch) { const db = load(); const c = db.characters.find(x => x.id === id)!; Object.assign(c, patch); c.hp_marked = Math.min(Math.max(c.hp_marked,0), c.hp_max); c.stress_marked = Math.min(Math.max(c.stress_marked,0), c.stress_max); c.hope = Math.min(Math.max(c.hope,0),6); save(db); emit({ t: 'char', cid: c.campaign_id, c }); return c },
  async deleteCharacter(id) { const db = load(); const c = db.characters.find(x => x.id === id); db.characters = db.characters.filter(x => x.id !== id); save(db); if (c) emit({ t: 'chardel', cid: c.campaign_id, id }) },
  async uploadPortrait(_c, _ch, blob) { return await new Promise<string>(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(blob) }) },
  async deletePortrait() {},
  async roll(cid, chid, req) {
    const db = load(), u = me()!; const forced = (window as any).__forceDice as [number, number] | undefined
    const m = req.manual; const h = m?.hope ?? forced?.[0] ?? d12(), f = m?.fear ?? forced?.[1] ?? d12(); const a = req.advantage ? req.advantage * (m?.adv ?? (1 + Math.floor(Math.random()*6))) : 0
    const out = h === f ? 'crit' : h > f ? 'hope' : 'fear'
    const ch = db.characters.find(x => x.id === chid)
    const r: Roll = { id: uid(), campaign_id: cid, character_id: chid, user_id: u.id, roller_name: ch?.name ?? u.display_name, label: req.label, hope_die: h, fear_die: f, adv_die: a, modifier: req.modifier, total: h + f + a + req.modifier, outcome: out, manual: !!m, reaction: !!req.reaction, kind: 'duality', created_at: new Date().toISOString() }
    db.rolls.unshift(r)
    const camp = db.campaigns.find(x => x.id === cid)!
    if (req.reaction) { save(db); emit({ t: 'roll', cid, r }); return r }
    if (chid) for (const c of (db.countdowns ?? []).filter(c => c.campaign_id === cid && c.auto_tick && c.value > 0)) { c.value = c.value - 1 <= 0 && c.loop ? c.max : c.value - 1; setTimeout(() => emit({ t: 'cd', cid }), 0) }
    if (out === 'fear') { const b = camp.fear; camp.fear = Math.min(12, camp.fear + 1); r.fear_gain = camp.fear - b }
    else if (ch) { const h0 = ch.hope, s0 = ch.stress_marked; ch.hope = Math.min(6, ch.hope + 1); if (out === 'crit') ch.stress_marked = Math.max(0, ch.stress_marked - 1); r.hope_gain = ch.hope - h0; r.stress_cleared = s0 - ch.stress_marked }
    save(db); emit({ t: 'roll', cid, r }); if (out === 'fear') emit({ t: 'campaign', cid, c: camp }); else if (ch) emit({ t: 'char', cid, c: ch })
    return r
  },
  async rollDice(cid, chid, req) {
    const db = load(), u = me()!; const ch = db.characters.find(x => x.id === chid)
    let sum = 0, crit = 0
    const groups = req.groups.map(g => { const rolls = req.manualSum != null ? [] : Array.from({ length: g.n }, () => 1 + Math.floor(Math.random() * g.sides)); rolls.forEach(v => sum += v); if (req.crit) crit += g.n * g.sides; return { ...g, rolls } })
    if (req.manualSum != null) sum = req.manualSum
    const r: Roll = { id: uid(), campaign_id: cid, character_id: chid, user_id: u.id, roller_name: ch?.name ?? u.display_name, label: req.label, group_id: req.groupId ?? null, hope_die: 0, fear_die: 0, adv_die: 0, modifier: req.bonus, total: sum + crit + req.bonus, outcome: null, manual: req.manualSum != null, kind: req.kind, dice: { groups, bonus: req.bonus, crit_bonus: crit }, damage_type: req.kind === 'damage' ? (req.type ?? 'phy') : null, crit: !!req.crit, created_at: new Date().toISOString() }
    db.rolls.unshift(r); save(db); emit({ t: 'roll', cid, r }); return r
  },
  async rollPool(cid, chid, req) {
    const db = load(), u = me()!; const ch = db.characters.find(x => x.id === chid)
    const forced = (window as any).__forcePool as number[] | undefined
    const pool = forced ?? Array.from({ length: req.dice }, () => 1 + Math.floor(Math.random() * 6))
    const kept = pool.slice().sort((a, b) => b - a).slice(req.cut)
    const top = kept[0] ?? 1
    const result = top === 6 ? 'trionfo' : top >= 4 ? 'conflitto' : 'disastro'
    const twist = kept.some((v, i) => kept.indexOf(v) !== i)
    const r: Roll = { id: uid(), campaign_id: cid, character_id: chid, user_id: u.id, roller_name: ch?.name ?? u.display_name, label: req.label, hope_die: 0, fear_die: 0, adv_die: 0, modifier: 0, total: top, outcome: null, kind: 'pool', dice: { pool, cut: req.cut, kept, result, twist, type: req.type } as any, created_at: new Date().toISOString() }
    db.rolls.unshift(r); save(db); emit({ t: 'roll', cid, r }); return r
  },
  async rollKob(cid, chid, req) {
    const db = load(), u = me()!; const ch = db.characters.find(x => x.id === chid)
    const have = ch ? (ch.data.tokens ?? 3) : 0
    if (ch && (req.tokens ?? 0) > have) throw new Error('Non hai abbastanza Segnalini Avversità')
    const { total, dice } = rollKobLocal({ ...req, sides: req.sides, target: req.target, stat: (req.stat ?? '') as any })
    if (ch) { ch.data = { ...ch.data, tokens: Math.max(0, have - (req.tokens ?? 0) + (dice.success === false ? (req.gain ?? 1) : 0)) }; emit({ t: 'char', cid, c: ch }) }
    const r: Roll = { id: uid(), campaign_id: cid, character_id: chid, user_id: u.id, roller_name: ch?.name ?? u.display_name, label: req.label, hope_die: 0, fear_die: 0, adv_die: 0, modifier: req.bonus ?? 0, total, outcome: null, kind: 'kob', dice: dice as any, created_at: new Date().toISOString() }
    db.rolls.unshift(r); save(db); emit({ t: 'roll', cid, r }); return r
  },
  async listKobEntries(cid) { return ((load() as any).kob ?? []).filter((x: any) => x.campaign_id === cid) },
  async addKobEntry(cid, e) { const db = load() as any; db.kob ??= []; const now = new Date().toISOString()
    const x = { id: uid(), campaign_id: cid, kind: e.kind, slot: e.slot ?? '', text: e.text ?? '', data: e.data ?? {}, author_id: e.anonymous ? null : me()!.id, created_at: now, updated_at: now }
    db.kob.push(x); save(db); emit({ t: 'kob', cid }); return x },
  async updateKobEntry(id, p) { const db = load() as any; const x = (db.kob ?? []).find((y: any) => y.id === id); if (x) { Object.assign(x, p, { updated_at: new Date().toISOString() }); save(db); emit({ t: 'kob', cid: x.campaign_id }) } },
  async deleteKobEntry(id) { const db = load() as any; const x = (db.kob ?? []).find((y: any) => y.id === id); db.kob = (db.kob ?? []).filter((y: any) => y.id !== id); save(db); if (x) emit({ t: 'kob', cid: x.campaign_id }) },
  async rollCoin(cid, chid, req) {
    const db = load(), u = me()!; const ch = db.characters.find(x => x.id === chid)
    const side = (window as any).__forceCoin ?? (Math.random() < 0.5 ? 'testa' : 'croce')
    const r: Roll = { id: uid(), campaign_id: cid, character_id: chid, user_id: u.id, roller_name: ch?.name ?? u.display_name, label: req.label, hope_die: 0, fear_die: 0, adv_die: 0, modifier: 0, total: side === req.fatal ? 0 : 1, outcome: null, kind: 'coin', dice: { side, fatal: req.fatal, success: side !== req.fatal } as any, created_at: new Date().toISOString() }
    db.rolls.unshift(r); save(db); emit({ t: 'roll', cid, r }); return r
  },
  async getEncounterView(cid) { return (load() as any).encview?.[cid] ?? null },
  async saveEncounterView(cid, v) { const db = load() as any; db.encview ??= {}; db.encview[cid] = v; save(db); emit({ t: 'foes', cid, v }) },
  async getTableState(cid) { return (load() as any).tstate?.[cid] ?? null },
  async saveTableState(cid, d) { const db = load() as any; db.tstate ??= {}; db.tstate[cid] = d; save(db); emit({ t: 'tstate', cid, d }) },
  async getShip(cid) { return (load() as any).ships?.[cid] ?? null },
  async saveShip(cid, d) { const db = load() as any; db.ships ??= {}; db.ships[cid] = d; save(db); emit({ t: 'ship', cid, d }) },
  async getWsGm(cid) { return (load() as any).wsgm?.[cid] ?? null },
  async saveWsGm(cid, d) { const db = load() as any; db.wsgm ??= {}; db.wsgm[cid] = d; save(db) },
  async listCampaignHomebrew(cid) { return ((load() as any).chb ?? []).filter((x: any) => x.campaign_id === cid).map((x: any) => ({ ...x.data, id: x.id })) },
  async saveCampaignHomebrew(cid, h) { const db = load() as any; db.chb ??= []; const { id, ...rest } = h; let x = id && db.chb.find((y: any) => y.id === id)
    if (x) x.data = rest; else { x = { id: uid(), campaign_id: cid, data: rest }; db.chb.push(x) }
    save(db); return { ...x.data, id: x.id } },
  async deleteCampaignHomebrew(id) { const db = load() as any; db.chb = (db.chb ?? []).filter((y: any) => y.id !== id); save(db) },
  async listGameContent(game, kind) { return ((window as any).__gameContent ?? []).filter((x: any) => (!kind || x.kind === kind)) },
  async listGmNotes(cid) { return ((load() as any).notes ?? []).filter((n: any) => n.campaign_id === cid).sort((a: any, b: any) => b.updated_at.localeCompare(a.updated_at)) },
  async saveGmNote(cid, n) { const db = load() as any; db.notes ??= []; const now = new Date().toISOString(); let x = n.id && db.notes.find((y: any) => y.id === n.id)
    if (x) Object.assign(x, n, { updated_at: now }); else { x = { id: uid(), campaign_id: cid, kind: 'nota', title: '', body: '', pinned: false, created_at: now, updated_at: now, ...n }; db.notes.push(x) }
    save(db); return x },
  async deleteGmNote(id) { const db = load() as any; db.notes = (db.notes ?? []).filter((n: any) => n.id !== id); save(db) },
  async listSessions(cid) { const db = load() as any; const from = Date.now() - 6 * 3600e3
    return (db.sessions ?? []).filter((x: any) => x.campaign_id === cid && Date.parse(x.starts_at) >= from).sort((a: any, b: any) => a.starts_at.localeCompare(b.starts_at))
      .map((x: any) => ({ ...x, votes: (db.svotes ?? []).filter((v: any) => v.session_id === x.id).map((v: any) => ({ user_id: v.user_id, vote: v.vote })) })) },
  async proposeSession(cid, startsAt) { const db = load() as any; db.sessions ??= []; const u = me()!.id, id = uid(); db.sessions.push({ id, campaign_id: cid, starts_at: startsAt, confirmed: false, note: '', proposed_by: u, created_at: new Date().toISOString() })
    if (db.campaigns.find((c: any) => c.id === cid)?.gm_id !== u) { db.svotes ??= []; db.svotes.push({ session_id: id, user_id: u, vote: 'si' }) }
    save(db); emit({ t: 'sessions', cid }) },
  async fixSession(cid, startsAt) { const db = load() as any; db.sessions ??= []; db.sessions.push({ id: uid(), campaign_id: cid, starts_at: startsAt, confirmed: true, note: '', created_at: new Date().toISOString() }); save(db); emit({ t: 'sessions', cid }) },
  async confirmSession(s) { const db = load() as any; const from = Date.now() - 6 * 3600e3
    db.sessions = (db.sessions ?? []).filter((x: any) => x.id === s.id || x.confirmed || x.campaign_id !== s.campaign_id || Date.parse(x.starts_at) < from).map((x: any) => (x.id === s.id ? { ...x, confirmed: true } : x)); save(db); emit({ t: 'sessions', cid: s.campaign_id }) },
  async deleteSession(id) { const db = load() as any; const x = (db.sessions ?? []).find((y: any) => y.id === id); db.sessions = (db.sessions ?? []).filter((y: any) => y.id !== id); save(db); emit({ t: 'sessions', cid: x?.campaign_id }) },
  async voteSession(id, vote) { const db = load() as any; const u = me()!.id; db.svotes = (db.svotes ?? []).filter((v: any) => !(v.session_id === id && v.user_id === u)); if (vote) db.svotes.push({ session_id: id, user_id: u, vote })
    const x = (db.sessions ?? []).find((y: any) => y.id === id); let fixed = false
    if (x && vote === 'si' && !x.confirmed) { const k = db.campaigns.find((c: any) => c.id === x.campaign_id); const pl = db.members.filter((m: any) => m.campaign_id === x.campaign_id && m.role === 'player').map((m: any) => m.user_id)
      if ((!x.proposed_by || x.proposed_by === k?.gm_id) && pl.length && pl.every((uid: string) => db.svotes.some((v: any) => v.session_id === id && v.user_id === uid && v.vote === 'si'))) { x.confirmed = true; fixed = true } }
    save(db); emit({ t: 'sessions', cid: x?.campaign_id }); return fixed },
  async listUpcomingSessions() { const db = load() as any; const u = me()!.id; const mine = new Set(db.members.filter((m: any) => m.user_id === u).map((m: any) => m.campaign_id))
    return (db.sessions ?? []).filter((x: any) => x.confirmed && mine.has(x.campaign_id) && Date.parse(x.starts_at) >= Date.now()).sort((a: any, b: any) => a.starts_at.localeCompare(b.starts_at))
      .map((x: any) => { const c = db.campaigns.find((k: any) => k.id === x.campaign_id); return { id: x.id, campaign_id: x.campaign_id, starts_at: x.starts_at, campaign_name: c?.name ?? '', game: c?.game ?? 'daggerheart' } }) },
  async googleStatus() { return { configured: false, linked: false, email: null } },
  async googleConnectUrl() { throw new Error('Non disponibile qui') },
  async googleUnlink() {},
  async googleSync() {},
  async calendarUrl() { return null },
  async listNotifications() { const db = load() as any; const u = me()!.id; return (db.notifs ?? []).filter((n: any) => n.user_id === u).sort((a: any, b: any) => b.created_at.localeCompare(a.created_at)) },
  async readNotifications(ids) { const db = load() as any; const u = me()!.id; const now = new Date().toISOString(); for (const n of db.notifs ?? []) if (n.user_id === u && !n.read_at && (!ids || ids.includes(n.id))) n.read_at = now; save(db); emit({ t: 'notifs' }) },
  async clearNotifications() { const db = load() as any; const u = me()!.id; db.notifs = (db.notifs ?? []).filter((n: any) => n.user_id !== u); save(db); emit({ t: 'notifs' }) },
  onNotifications(cb) { const f = (e: any) => { if (e.data?.t === 'notifs') cb() }; bc.addEventListener('message', f); local.addEventListener('m', f); return () => { bc.removeEventListener('message', f); local.removeEventListener('m', f) } },
  async listHandouts(cid) { const db = load() as any; const u = me()!.id; const gm = db.campaigns.find((c: any) => c.id === cid)?.gm_id === u
    return (db.handouts ?? []).filter((h: any) => h.campaign_id === cid && (gm || (h.sent_at && (h.revealed || !h.recipients.length || h.recipients.includes(u))))).sort((a: any, b: any) => b.created_at.localeCompare(a.created_at)) },
  async saveHandout(cid, h) { const db = load() as any; db.handouts ??= []; const now = new Date().toISOString(); let x = h.id && db.handouts.find((y: any) => y.id === h.id)
    if (x) Object.assign(x, h, { updated_at: now }); else { x = { campaign_id: cid, title: '', body: '', image_url: null, recipients: [], revealed: false, sent_at: null, created_at: now, updated_at: now, ...h, id: uid() }; db.handouts.push(x) }
    save(db); emit({ t: 'handouts', cid }); return x },
  async deleteHandout(h) { const db = load() as any; db.handouts = (db.handouts ?? []).filter((x: any) => x.id !== h.id); save(db); emit({ t: 'handouts', cid: h.campaign_id }) },
  async setSpotlight(cid, target, reset) { const db = load() as any; db.tstate ??= {}; const d = db.tstate[cid] ?? {}; const s = d.spotlight ?? {}
    const counts = reset ? {} : { ...(s.counts ?? {}) }; if (target && target !== s.id) counts[target] = (counts[target] ?? 0) + 1
    d.spotlight = { id: target, at: new Date().toISOString(), by: me()!.id, counts }; db.tstate[cid] = d; save(db); emit({ t: 'tstate', cid, d }); return d.spotlight },
  async listPlayerNotes(cid) { const u = me()!.id; return ((load() as any).pnotes ?? []).filter((n: any) => n.campaign_id === cid && (n.user_id === u || n.shared)).sort((a: any, b: any) => b.updated_at.localeCompare(a.updated_at)) },
  async savePlayerNote(cid, n) { const db = load() as any; db.pnotes ??= []; const now = new Date().toISOString(); let x = n.id && db.pnotes.find((y: any) => y.id === n.id)
    if (x) Object.assign(x, n, { updated_at: now }); else { x = { id: uid(), campaign_id: cid, user_id: me()!.id, kind: 'nota', title: '', body: '', shared: false, created_at: now, updated_at: now, ...n }; db.pnotes.push(x) }
    save(db); return x },
  async deletePlayerNote(id) { const db = load() as any; db.pnotes = (db.pnotes ?? []).filter((n: any) => n.id !== id); save(db) },
  async listEncounters(cid) { return (load().encounters ?? []).filter(e => e.campaign_id === cid).sort((a, b) => b.updated_at.localeCompare(a.updated_at)) },
  async saveEncounter(cid, e) { const db = load(); db.encounters ??= []; let x = e.id && db.encounters.find(y => y.id === e.id); const now = new Date().toISOString()
    if (x) Object.assign(x, e, { updated_at: now }); else { x = { id: uid(), campaign_id: cid, name: '', units: [], active: true, stage: 'pronto', created_at: now, updated_at: now, ...e }; db.encounters.push(x) }
    save(db); return x },
  async deleteEncounter(id) { const db = load(); db.encounters = (db.encounters ?? []).filter(e => e.id !== id); save(db) },
  async listCustomAdversaries(cid) { return (load().customAdv ?? []).filter(a => a.campaign_id === cid).map(a => ({ ...a.data, id: a.id, custom: true })) },
  async saveCustomAdversary(cid, a) { const db = load(); db.customAdv ??= []; const { id, ...rest } = a; let x = db.customAdv.find(y => y.id === id)
    if (x) x.data = rest; else { x = { id: uid(), owner: me()!.id, campaign_id: cid, data: rest }; db.customAdv.push(x) } save(db); return { ...x.data, id: x.id, custom: true } },
  async deleteCustomAdversary(id) { const db = load(); db.customAdv = (db.customAdv ?? []).filter(a => a.id !== id); save(db) },
  async listCountdowns(cid) { const db = load(); const gm = db.campaigns.find(x => x.id === cid)?.gm_id === me()!.id
    return (db.countdowns ?? []).filter(c => c.campaign_id === cid && (gm || c.visible)).sort((a, b) => a.sort - b.sort) },
  async saveCountdown(cid, c) { const db = load(); db.countdowns ??= []; let x = c.id && db.countdowns.find(y => y.id === c.id)
    if (x) Object.assign(x, c, { updated_at: new Date().toISOString() }); else { x = { id: uid(), campaign_id: cid, name: '', note: '', max: 4, value: 4, kind: 'consequence', visible: true, auto_tick: false, loop: false, sort: Date.now() % 1e9, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...c }; db.countdowns.push(x) }
    save(db); emit({ t: 'cd', cid }); return x },
  async deleteCountdown(id) { const db = load(); const x = db.countdowns?.find(y => y.id === id); db.countdowns = (db.countdowns ?? []).filter(y => y.id !== id); save(db); if (x) emit({ t: 'cd', cid: x.campaign_id }) },
  async getActiveTag(cid) { const t = (load().tags ?? []).filter(x => x.campaign_id === cid); return t[t.length - 1] ?? null },
  async tagOpen(chid) { const db = load(); db.tags ??= []; const c = db.characters.find(x => x.id === chid)!
    if (db.tags.some(t => t.campaign_id === c.campaign_id && (t.status === 'open' || t.status === 'joined'))) throw new Error("C'è già un Tiro Combinato in corso")
    if (c.hope < 3) throw new Error('Servono 3 Speranza per il Tiro Combinato'); c.hope -= 3
    const now = new Date().toISOString(); const t = { id: uid(), campaign_id: c.campaign_id, initiator_char: c.id, initiator_user: me()!.id, partner_char: null, partner_user: null, difficulty: null, status: 'open', chosen_roll: null, success: null, created_at: now, updated_at: now }
    db.tags.push(t); save(db); emit({ t: 'char', cid: c.campaign_id, c }); emit({ t: 'tag', cid: c.campaign_id, tag: t }); return t },
  async tagJoin(tid, chid) { const db = load(); const t = db.tags.find(x => x.id === tid); if (!t || t.status !== 'open') throw new Error('Qualcun altro ha già accettato, o il tiro è stato annullato')
    Object.assign(t, { partner_char: chid, partner_user: me()!.id, status: 'joined', updated_at: new Date().toISOString() }); save(db); emit({ t: 'tag', cid: t.campaign_id, tag: t }); return t },
  async tagCancel(tid) { const db = load(); const t = db.tags.find(x => x.id === tid); if (!t) return; const c = db.characters.find(x => x.id === t.initiator_char)!; c.hope = Math.min(6, c.hope + 3)
    db.rolls = db.rolls.filter(r => r.group_id !== tid); t.status = 'cancelled'; save(db); emit({ t: 'char', cid: t.campaign_id, c }); emit({ t: 'tag', cid: t.campaign_id, tag: t }) },
  async tagSetDifficulty(tid, d) { const db = load(); const t = db.tags.find(x => x.id === tid); t.difficulty = d; save(db); emit({ t: 'tag', cid: t.campaign_id, tag: t }) },
  async tagRoll(tid, chid, mod, label, manual) { const db = load(); const t = db.tags.find(x => x.id === tid); const c = db.characters.find(x => x.id === chid)!
    const forced = (window as any).__forceTag as number[] | undefined; const h = manual?.hope ?? forced?.[0] ?? d12(), f = manual?.fear ?? forced?.[1] ?? d12(); const o = h === f ? 'crit' : h > f ? 'hope' : 'fear'
    const r = { id: uid(), campaign_id: t.campaign_id, character_id: c.id, user_id: me()!.id, roller_name: c.name, label: ('Tiro Combinato ' + label).trim(), hope_die: h, fear_die: f, adv_die: 0, modifier: mod, total: h + f + mod, outcome: o, kind: 'duality', group_id: tid, pending: true, manual: !!manual, created_at: new Date().toISOString() } as Roll
    db.rolls.unshift(r); save(db); emit({ t: 'roll', cid: t.campaign_id, r }); return r },
  async tagResolve(tid, rid) { const db = load(); const t = db.tags.find(x => x.id === tid); if (t.difficulty == null) throw new Error('Il master non ha ancora fissato la Difficoltà')
    const r = db.rolls.find(x => x.id === rid)!; const camp = db.campaigns.find(x => x.id === t.campaign_id)!; const eff: any = {}
    if (r.outcome === 'fear') { const b = camp.fear; camp.fear = Math.min(12, b + 2); eff.fear = camp.fear - b; emit({ t: 'campaign', cid: camp.id, c: camp }) }
    else { eff.hope = {}; eff.stress = {}; for (const id of [t.initiator_char, t.partner_char]) { const ch = db.characters.find(c => c.id === id)!; const h0 = ch.hope, s0 = ch.stress_marked; ch.hope = Math.min(6, ch.hope + 1); if (r.outcome === 'crit') ch.stress_marked = Math.max(0, ch.stress_marked - 1); eff.hope[id] = ch.hope - h0; eff.stress[id] = s0 - ch.stress_marked; emit({ t: 'char', cid: camp.id, c: ch }) } }
    const ok = r.outcome === 'crit' || r.total >= t.difficulty
    db.rolls.filter(x => x.group_id === tid && x.kind === 'duality' && x.id !== rid).forEach(x => emit({ t: 'rolldel', cid: camp.id, id: x.id }))
    db.rolls = db.rolls.filter(x => !(x.group_id === tid && x.kind === 'duality' && x.id !== rid))
    Object.assign(r, { pending: false, effects: eff, label: r.label + (ok ? ' (riuscito)' : ' (fallito)') })
    Object.assign(t, { status: 'resolved', chosen_roll: rid, success: ok, updated_at: new Date().toISOString() })
    save(db); emit({ t: 'rollupd', cid: camp.id, r }); emit({ t: 'tag', cid: camp.id, tag: t }); return t },
  async protectLife(from, to) {
    const db = load(); const a = db.characters.find(x => x.id === from)!, b = db.characters.find(x => x.id === to)!
    if (a.hope < 3) throw new Error('Servono 3 Speranza'); a.hope -= 3; b.hp_marked = Math.max(0, b.hp_marked - 1); save(db); emit({ t: 'char', cid: a.campaign_id, c: a }); emit({ t: 'char', cid: a.campaign_id, c: b })
  },
  async undoRoll(id, revert) { const db = load(); const r = db.rolls.find(x => x.id === id); if (!r) return
    const camp = db.campaigns.find(x => x.id === r.campaign_id)!; if (camp.gm_id !== me()!.id) throw new Error('Solo il master può annullare i tiri')
    const ch = db.characters.find(x => x.id === r.character_id)
    if (revert && (r.kind ?? 'duality') === 'duality') { if (r.outcome === 'fear') { camp.fear = Math.max(0, camp.fear - (r.fear_gain ?? 1)); emit({ t: 'campaign', cid: camp.id, c: camp }) } else if (ch) { ch.hope = Math.max(0, ch.hope - (r.hope_gain ?? 1)); ch.stress_marked = Math.min(ch.stress_max, ch.stress_marked + (r.stress_cleared ?? 0)); emit({ t: 'char', cid: camp.id, c: ch }) } }
    db.rolls = db.rolls.filter(x => x.id !== id); save(db); emit({ t: 'rolldel', cid: camp.id, id }) },
  async listRolls(cid, limit = 30) { return load().rolls.filter(r => r.campaign_id === cid).slice(0, limit) },
  async listRecaps(cid) { return (load().recaps ?? []).filter(r => r.campaign_id === cid).sort((a, b) => (a.number ?? 1e9) - (b.number ?? 1e9)) },
  async saveRecap(cid, r) { const db = load(); db.recaps ??= []; let x = r.id && db.recaps.find(y => y.id === r.id)
    if (x) Object.assign(x, r, { updated_at: new Date().toISOString() }); else { x = { id: uid(), campaign_id: cid, author_id: me()!.id, number: null, title: '', played_on: null, body: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...r }; db.recaps.push(x) }
    save(db); emit({ t: 'recaps', cid }); return x },
  async deleteRecap(id) { const db = load(); const x = db.recaps?.find(y => y.id === id); db.recaps = (db.recaps ?? []).filter(y => y.id !== id); save(db); if (x) emit({ t: 'recaps', cid: x.campaign_id }) },
  async listMaps(cid) { return ((load() as any).maps ?? []).filter((m: any) => m.campaign_id === cid) },
  async addMap(cid, title, image_url) { const db = load() as any; db.maps ??= []; const m = { id: uid(), campaign_id: cid, title, image_url, active: false, locked: false, fog_on: false, fog: null, fog_cols: 64, fog_rows: 40, fog_auto: 0, created_at: new Date().toISOString() }; db.maps.push(m); save(db); emit({ t: 'maps', cid }); return m },
  async updateMap(id, patch) { const db = load() as any; const m = db.maps.find((x: any) => x.id === id); Object.assign(m, patch); save(db); emit({ t: 'maps', cid: m.campaign_id }) },
  async setActiveMap(id) { const db = load() as any; const m = db.maps.find((x: any) => x.id === id); db.maps.forEach((x: any) => { if (x.campaign_id === m.campaign_id) x.active = x.id === id }); save(db); emit({ t: 'maps', cid: m.campaign_id }) },
  async deleteMap(m) { const db = load() as any; db.maps = db.maps.filter((x: any) => x.id !== m.id); db.mapTokens = (db.mapTokens ?? []).filter((t: any) => t.map_id !== m.id); save(db); emit({ t: 'maps', cid: m.campaign_id }) },
  async listTokens(mapId) { return ((load() as any).mapTokens ?? []).filter((t: any) => t.map_id === mapId) },
  async addTokens(map, tokens) { const db = load() as any; db.mapTokens ??= []; for (const t of tokens) { const row = { ...t, id: uid(), map_id: map.id, campaign_id: map.campaign_id }; db.mapTokens.push(row); emit({ t: 'tok', cid: map.campaign_id, tok: row }) } save(db) },
  async updateToken(id, patch) { const db = load() as any; const t = db.mapTokens.find((x: any) => x.id === id); Object.assign(t, patch); save(db); emit({ t: 'tok', cid: t.campaign_id, tok: t }) },
  async moveToken(id, x, y, path) { const db = load() as any; const t = db.mapTokens.find((z: any) => z.id === id); const m = db.maps.find((z: any) => z.id === t.map_id); const k = db.campaigns.find((c: any) => c.id === t.campaign_id)
    if (k.gm_id !== me()!.id) { const ch = db.characters.find((c: any) => c.id === t.character_id); if (!ch || ch.owner_id !== me()!.id) throw new Error('Puoi muovere solo il tuo personaggio'); if (m.locked) throw new Error('Il master ha bloccato i movimenti') }
    t.x = Math.min(1, Math.max(0, x)); t.y = Math.min(1, Math.max(0, y))
    if (m.fog_on && m.fog_auto > 0 && t.character_id) { const n = m.fog_cols * m.fog_rows, bytes = new Uint8Array(Math.ceil(n / 8)); const hx = m.fog ?? ''; for (let i = 0; i < bytes.length && i * 2 < hx.length; i++) bytes[i] = parseInt(hx.slice(i * 2, i * 2 + 2), 16)
      const pts = [...(path ?? []), t.x, t.y]; for (let q = 0; q < pts.length; q += 2) { const cx = pts[q] * m.fog_cols, cy = pts[q + 1] * m.fog_rows, r = m.fog_auto; for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(m.fog_rows - 1, Math.ceil(cy + r)); j++) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(m.fog_cols - 1, Math.ceil(cx + r)); i++) if ((i + .5 - cx) ** 2 + (j + .5 - cy) ** 2 <= r * r) { const k = j * m.fog_cols + i; bytes[k >> 3] |= 1 << (k & 7) } }
      if (m.rooms && m.room_reveal !== false) { const rb = (q: number) => parseInt(m.rooms.slice(q * 2, q * 2 + 2), 16) || 0; const ids = new Set<number>(); for (let q = 0; q < pts.length; q += 2) { const id = rb(Math.min(m.fog_rows - 1, Math.floor(pts[q + 1] * m.fog_rows)) * m.fog_cols + Math.min(m.fog_cols - 1, Math.floor(pts[q] * m.fog_cols))); if (id) ids.add(id) }
        for (let q = 0; q < m.fog_cols * m.fog_rows; q++) if (ids.has(rb(q))) bytes[q >> 3] |= 1 << (q & 7) }
      m.fog = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); emit({ t: 'maps', cid: m.campaign_id }) }
    save(db); emit({ t: 'tok', cid: t.campaign_id, tok: t }) },
  async deleteToken(id) { const db = load() as any; const t = db.mapTokens.find((x: any) => x.id === id); db.mapTokens = db.mapTokens.filter((x: any) => x.id !== id); save(db); emit({ t: 'tokdel', cid: t?.campaign_id, id }) },
  mapLive(cid, h) { const me_ = Math.random().toString(36); const f = (e: MessageEvent) => { const m = e.data; if (m.cid !== cid || m.from === me_) return; if (m.t === 'mapmove') h.onMove(m.id, m.x, m.y); if (m.t === 'mapfog') h.onFog?.(m.map, m.hex) }
    bc.addEventListener('message', f); return { send(id, x, y) { bc.postMessage({ t: 'mapmove', cid, id, x, y, from: me_ }) }, sendFog(map, hex) { bc.postMessage({ t: 'mapfog', cid, map, hex, from: me_ }) }, close() { bc.removeEventListener('message', f) } } },
  async screenCode(cid, regenerate) { const db = load() as any; db.screens ??= {}; if (!db.screens[cid] || regenerate) db.screens[cid] = Math.random().toString(36).slice(2, 8).toUpperCase(); save(db); return db.screens[cid] },
  async screenState(code) { const db = load() as any; const cid = Object.keys(db.screens ?? {}).find(k => db.screens[k] === code.trim().toUpperCase()); if (!cid) return null
    const k = db.campaigns.find((c: any) => c.id === cid); const m = (db.maps ?? []).find((x: any) => x.campaign_id === cid && x.active) ?? null
    return { campaign_id: cid, campaign_name: k.name, game: k.game, map: m, tokens: m ? (db.mapTokens ?? []).filter((t: any) => t.map_id === m.id) : [] } },
  async listMedia(cid) { return (load().media ?? []).filter(m => m.campaign_id === cid).sort((a, b) => a.sort - b.sort) },
  async addMedia(cid, items) { const db = load(); db.media ??= []; const out = items.map(i => ({ id: uid(), campaign_id: cid, url: null, drive_id: null, sort: 0, created_by: me()!.id, created_at: new Date().toISOString(), ...i })); db.media.push(...out); save(db); emit({ t: 'media', cid }); return out },
  async updateMedia(id, patch) { const db = load(); const m = db.media!.find(x => x.id === id); Object.assign(m, patch); save(db); emit({ t: 'media', cid: m.campaign_id }) },
  async deleteMedia(m) { const db = load(); db.media = (db.media ?? []).filter(x => x.id !== m.id); save(db); emit({ t: 'media', cid: m.campaign_id }) },
  // nella demo le immagini restano nel browser: le salvo come data URL
  async uploadMedia(_c, blob) { return await new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => ko(r.error); r.readAsDataURL(blob) }) },
  subscribe(cid, h) {
    const f = (e: MessageEvent) => { const m = e.data; if (m.cid !== cid) return
      if (m.t === 'char') h.onCharacter?.(m.c); if (m.t === 'chardel') h.onCharacterDelete?.(m.id); if (m.t === 'campaign') h.onCampaign?.(m.c); if (m.t === 'roll') h.onRoll?.(m.r); if (m.t === 'rolldel') h.onRollDelete?.(m.id); if (m.t === 'rollupd') h.onRollUpdate?.(m.r); if (m.t === 'tag') h.onTag?.(m.tag); if (m.t === 'cd') h.onCountdowns?.(); if (m.t === 'members') h.onMembers?.(); if (m.t === 'recaps') h.onRecaps?.(); if (m.t === 'media') h.onMedia?.(); if (m.t === 'ship') h.onShip?.(m.d); if (m.t === 'tstate') h.onTableState?.(m.d); if (m.t === 'handouts') h.onHandouts?.(); if (m.t === 'sessions') h.onSessions?.(); if (m.t === 'kob') h.onKob?.(); if (m.t === 'maps') h.onMaps?.(); if (m.t === 'tok') h.onMapToken?.(m.tok); if (m.t === 'tokdel') h.onMapTokenDelete?.(m.id); if (m.t === 'foes') h.onFoes?.(m.v) }
    bc.addEventListener('message', f); local.addEventListener('m', f as any)
    return () => { bc.removeEventListener('message', f); local.removeEventListener('m', f as any) }
  },
}

/** Cancella tutto quello che la demo ha salvato in questo browser e ricomincia da capo. */
export function resetDemo() {
  try { localStorage.removeItem(K) } catch { /* niente */ }
  location.hash = '#/'
  location.reload()
}
export function wipeDemo() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('gcdemo:')) localStorage.removeItem(k) } catch { /* niente */ }
}
