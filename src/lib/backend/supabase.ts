import { PRIVACY_VERSION } from '../privacy'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { GmNote, AdminUser, AppInvite, AppNotification, DemoStatus, GameSession, Handout, KobEntryRow, PlayerNote, Spotlight, Adversary, Backend, Homebrew, Campaign, CampaignWithRole, Character, Countdown, Draft, Encounter, EncounterView, GameMap, MapToken, Media, PushDevice, ScreenState, Member, Recap, Roll, TagTeam, User } from '../types'

function fail(error: { message: string } | null) {
  if (error) throw new Error(translate(error.message))
}

function translate(msg: string) {
  if (/Invalid login credentials/i.test(msg)) return 'Email o password non corrette.'
  if (/User already registered/i.test(msg)) return 'Esiste già un account con questa email.'
  if (/Email not confirmed/i.test(msg)) return 'Conferma prima l’email: controlla la posta.'
  if (/Password should be/i.test(msg)) return 'La password deve avere almeno 6 caratteri.'
  return msg
}

export function createSupabaseBackend(url: string, key: string): Backend {
  const sb: SupabaseClient = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    realtime: { params: { eventsPerSecond: 20 } },
  })

  // arrivati dal link dell'email «password dimenticata»: prima di tutto si sceglie la nuova password
  let recovering = typeof location !== 'undefined' && /type=recovery/.test(location.hash + location.search)

  async function toUser(u: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null | undefined): Promise<User | null> {
    if (!u) return null
    const [{ data }, admin] = await Promise.all([
      sb.from('profiles').select('display_name, must_change_password, privacy_version, tour_seen, created_at').eq('id', u.id).maybeSingle(),
      sb.rpc('is_app_admin').then(r => r.data === true, () => false),
    ])
    return { id: u.id, email: u.email ?? '', display_name: data?.display_name ?? String(u.user_metadata?.display_name ?? u.email ?? ''), must_change_password: !!data?.must_change_password || recovering, admin, privacy_version: data ? (data as { privacy_version?: string | null }).privacy_version ?? null : undefined,
      tour_seen: (data as { tour_seen?: number } | null)?.tour_seen ?? undefined, joined: (data as { created_at?: string } | null)?.created_at }
  }

  /** Riallinea i calendari Google collegati: non blocca mai l'app se Google non risponde. */
  const gsync = async (campaignId?: string) => {
    await sb.functions.invoke('google-calendar/sync', { method: 'POST', body: campaignId ? { campaign_id: campaignId } : {} }).catch(() => {})
  }
  return {
    mode: 'supabase',

    async getUser() {
      const { data } = await sb.auth.getSession()
      return toUser(data.session?.user)
    },
    onAuthChange(cb) {
      // niente chiamate a Supabase dentro la callback (rischio deadlock): rimando al giro successivo
      const { data } = sb.auth.onAuthStateChange((e, session) => {
        if (e === 'PASSWORD_RECOVERY') recovering = true
        setTimeout(() => { toUser(session?.user).then(cb) }, 0) })
      return () => data.subscription.unsubscribe()
    },
    async signUp(email, password, displayName, invite) {
      const code = invite.trim().toUpperCase()
      const { data: ok } = await sb.rpc('check_app_invite', { p_code: code })
      if (ok !== true) throw new Error('Codice invito non valido o già usato. Chiedilo a chi gestisce l’app.')
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { display_name: displayName, invite: code, privacy: PRIVACY_VERSION } } })
      if (error && /PRIVACY/i.test(error.message)) throw new Error('Per registrarti devi prendere visione dell’informativa privacy.')
      if (error && /database error|INVITO/i.test(error.message)) throw new Error('Codice invito non valido o già usato. Chiedilo a chi gestisce l’app.')
      fail(error)
      return { needsConfirm: !data.session }
    },
    async setTourSeen(version) { await sb.rpc('set_tour_seen', { p_version: version }) },
    async pushPublicKey() {
      const { data } = await sb.rpc('push_public_key')
      if (data) return data as string
      const r = await sb.functions.invoke('push', { method: 'POST', body: { action: 'key' } })
      return (r.data as { key?: string } | null)?.key ?? null
    },
    async savePushSubscription(kind, endpoint, p256dh, auth, label) {
      const { error } = await sb.rpc('save_push_subscription', { p_kind: kind, p_endpoint: endpoint, p_p256dh: p256dh ?? null, p_auth: auth ?? null, p_label: label ?? '' })
      fail(error)
    },
    async listPushDevices() {
      const { data, error } = await sb.from('push_subscriptions').select('id, kind, label, endpoint, created_at, last_ok').order('created_at')
      fail(error)
      return (data ?? []) as PushDevice[]
    },
    async deletePushSubscription(endpoint) { await sb.from('push_subscriptions').delete().eq('endpoint', endpoint) },
    async getPushOff() {
      const { data: s } = await sb.auth.getSession()
      const { data } = await sb.from('profiles').select('push_off').eq('id', s.session?.user.id ?? '').maybeSingle()
      return ((data as { push_off?: string[] } | null)?.push_off) ?? []
    },
    async setPushOff(kinds) { const { error } = await sb.rpc('set_push_off', { p_kinds: kinds }); fail(error) },
    async testPush(delay) {
      const { data, error } = await sb.functions.invoke('push', { method: 'POST', body: { action: 'test', delay: delay ?? 0 } })
      if (error) throw new Error('Invio di prova non riuscito')
      return data as { sent: number; devices: number }
    },
    async acceptPrivacy(version) {
      const { error } = await sb.rpc('accept_privacy', { p_version: version })
      fail(error)
    },
    async exportMyData() {
      const { data: s } = await sb.auth.getSession()
      const uid = s.session!.user.id
      const q = async (t: string, build: (x: any) => any) => { const { data } = await build(sb.from(t).select('*')); return data ?? [] }
      const [profile, memberships, characters, rolls, notes, drafts, customAdv] = await Promise.all([
        q('profiles', x => x.eq('id', uid)),
        q('campaign_members', x => x.eq('user_id', uid)),
        q('characters', x => x.eq('owner_id', uid)),
        q('rolls', x => x.eq('user_id', uid)),
        q('gm_notes', x => x),
        q('character_drafts', x => x.eq('user_id', uid)),
        q('custom_adversaries', x => x.eq('owner_id', uid)),
      ])
      const ids = (memberships as { campaign_id: string }[]).map(m => m.campaign_id)
      const campaigns = ids.length ? (await sb.from('campaigns').select('*').in('id', ids)).data ?? [] : []
      return { esportato_il: new Date().toISOString(), account: { id: uid, email: s.session!.user.email, creato_il: s.session!.user.created_at }, profilo: profile[0] ?? null, campagne: campaigns, partecipazioni: memberships, personaggi: characters, tiri: rolls, appunti_del_master: notes, bozze: drafts, avversari_personalizzati: customAdv }
    },
    async deleteMyAccount() {
      const { data: s } = await sb.auth.getSession()
      const uid = s.session!.user.id
      // prima i ritratti dei miei personaggi (i file non spariscono da soli)
      const { data: chars } = await sb.from('characters').select('data').eq('owner_id', uid)
      const paths = (chars ?? []).map((c: any) => String(c.data?.portrait_url ?? '')).filter(u => u.includes('/portraits/')).map(u => decodeURIComponent(u.slice(u.indexOf('/portraits/') + '/portraits/'.length)))
      if (paths.length) await sb.storage.from('portraits').remove(paths).catch(() => {})
      const { error } = await sb.rpc('delete_my_account')
      fail(error)
      await sb.auth.signOut().catch(() => {})
    },
    async listAppInvites() {
      const { data, error } = await sb.from('app_invites').select('code, note, created_at, used_email, used_at').order('created_at', { ascending: false })
      fail(error)
      return (data ?? []) as AppInvite[]
    },
    async createAppInvite(note) {
      const { data, error } = await sb.rpc('create_app_invite', { p_note: note })
      fail(error)
      return data as AppInvite
    },
    async deleteAppInvite(code) {
      const { error } = await sb.rpc('delete_app_invite', { p_code: code })
      fail(error)
    },
    async demoStatus() {
      const { data, error } = await sb.rpc('demo_status')
      fail(error)
      return data as DemoStatus
    },
    async setDemo(open, reset = false) {
      const { data, error } = await sb.rpc('set_demo', { p_open: open, p_reset: reset })
      fail(error)
      return data as DemoStatus
    },
    async changePassword(password) {
      // prima tolgo il segno di password temporanea: l'aggiornamento dell'utente rilegge il profilo
      await sb.rpc('password_changed')
      const { error } = await sb.auth.updateUser({ password })
      fail(error)
      recovering = false
    },
    async requestPasswordReset(email) {
      const redirectTo = location.origin + location.pathname
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo })
      if (error && /not authorized|smtp|sending|rate limit/i.test(error.message)) throw new Error('NO_EMAIL')
      fail(error)
    },
    async updateDisplayName(name) {
      const { data: s } = await sb.auth.getSession()
      const { error } = await sb.from('profiles').update({ display_name: name }).eq('id', s.session!.user.id)
      fail(error)
    },
    async adminListUsers() {
      const { data, error } = await sb.rpc('admin_list_users')
      fail(error)
      return (data ?? []) as AdminUser[]
    },
    async adminResetPassword(userId) {
      const { data, error } = await sb.rpc('admin_reset_password', { p_user: userId })
      fail(error)
      return data as string
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password })
      fail(error)
    },
    async signOut() { await sb.auth.signOut() },

    async listMyCampaigns() {
      const { data: s } = await sb.auth.getSession()
      const uid = s.session?.user.id
      const { data, error } = await sb.from('campaign_members').select('role, campaigns(*)').eq('user_id', uid!)
      fail(error)
      return (data ?? []).filter((r: any) => r.campaigns).map((r: any) => ({ ...(r.campaigns as Campaign), role: r.role })) as CampaignWithRole[]
    },
    async createCampaign(name, description, game = 'daggerheart', oneshot = false) {
      const { data, error } = await sb.rpc('create_campaign', { p_name: name, p_description: description })
      fail(error)
      const c = data as Campaign
      if (game !== 'daggerheart' || oneshot) {
        const { error: e2 } = await sb.from('campaigns').update(oneshot ? { game, oneshot } : { game }).eq('id', c.id)
        fail(e2)
        c.game = game
        c.oneshot = oneshot
      }
      return c
    },
    async soloCampaign(game = 'daggerheart') {
      const { data, error } = await sb.rpc('solo_campaign', { p_game: game })
      fail(error)
      return data as Campaign
    },
    async joinCampaign(code) {
      const { data, error } = await sb.rpc('join_campaign', { p_code: code })
      fail(error)
      return data as Campaign
    },
    async getCampaign(id) {
      const { data, error } = await sb.from('campaigns').select('*').eq('id', id).single()
      fail(error)
      return data as Campaign
    },
    async updateCampaign(id, patch) {
      const { error } = await sb.from('campaigns').update(patch).eq('id', id)
      fail(error)
    },
    async leaveCampaign(id) {
      const { data, error } = await sb.rpc('leave_campaign', { p_campaign: id })
      fail(error)
      return (data as number) ?? 0
    },
    async removeMember(campaignId, userId) {
      const { data, error } = await sb.rpc('remove_member', { p_campaign: campaignId, p_user: userId })
      fail(error)
      return (data as number) ?? 0
    },
    async listDrafts() {
      const { data, error } = await sb.from('character_drafts').select('campaign_id, game, name, state, updated_at, expires_at, campaigns(name, solo)').gt('expires_at', new Date().toISOString()).order('updated_at', { ascending: false })
      fail(error)
      return (data ?? []).map((d: any) => ({ ...d, campaign_name: d.campaigns?.name, solo: d.campaigns?.solo, campaigns: undefined })) as Draft[]
    },
    async getDraft(campaignId) {
      const { data, error } = await sb.from('character_drafts').select('campaign_id, game, name, state, updated_at, expires_at').eq('campaign_id', campaignId).gt('expires_at', new Date().toISOString()).maybeSingle()
      fail(error)
      return (data as Draft) ?? null
    },
    async saveDraft(campaignId, game, name, state) {
      const { data: s } = await sb.auth.getSession()
      const { error } = await sb.from('character_drafts').upsert({ user_id: s.session?.user.id, campaign_id: campaignId, game, name, state })
      fail(error)
    },
    async deleteDraft(campaignId) {
      const { error } = await sb.from('character_drafts').delete().eq('campaign_id', campaignId)
      fail(error)
    },
    async moveCharacter(characterId, campaignId) {
      const { data, error } = await sb.rpc('move_character', { p_char: characterId, p_campaign: campaignId })
      fail(error)
      return data as Character
    },
    async assignCharacter(characterId, userId) {
      const { data, error } = await sb.rpc('assign_character', { p_char: characterId, p_user: userId })
      fail(error)
      return data as Character
    },
    async deleteCampaign(id) {
      const { error } = await sb.from('campaigns').delete().eq('id', id)
      fail(error)
    },
    async listMembers(campaignId) {
      const { data, error } = await sb.from('campaign_members').select('campaign_id, user_id, role, profiles(display_name)').eq('campaign_id', campaignId)
      fail(error)
      return (data ?? []).map((m: any) => ({ campaign_id: m.campaign_id, user_id: m.user_id, role: m.role, display_name: m.profiles?.display_name ?? '' })) as Member[]
    },

    async listCharacters(campaignId) {
      const { data, error } = await sb.from('characters').select('*').eq('campaign_id', campaignId).order('created_at')
      fail(error)
      return (data ?? []) as Character[]
    },
    async getCharacter(id) {
      const { data, error } = await sb.from('characters').select('*').eq('id', id).single()
      fail(error)
      return data as Character
    },
    async createCharacter(c) {
      const { data: s } = await sb.auth.getSession()
      const { data, error } = await sb.from('characters').insert({ ...c, owner_id: s.session?.user.id }).select().single()
      fail(error)
      return data as Character
    },
    async updateCharacter(id, patch) {
      const { data, error } = await sb.from('characters').update(patch).eq('id', id).select().single()
      fail(error)
      return data as Character
    },
    async deleteCharacter(id) {
      const { error } = await sb.from('characters').delete().eq('id', id)
      fail(error)
    },

    async uploadPortrait(campaignId, characterId, image) {
      const ext = image.type === 'image/webp' ? 'webp' : 'jpg'
      const path = `${campaignId}/${characterId}/${Date.now()}.${ext}`
      const { error } = await sb.storage.from('portraits').upload(path, image, { contentType: image.type, upsert: false, cacheControl: '31536000' })
      fail(error)
      return sb.storage.from('portraits').getPublicUrl(path).data.publicUrl
    },
    async deletePortrait(url) {
      const i = url.indexOf('/portraits/')
      if (i < 0) return
      await sb.storage.from('portraits').remove([decodeURIComponent(url.slice(i + '/portraits/'.length))])
    },

    async roll(campaignId, characterId, req) {
      const { data, error } = await sb.rpc('roll_duality', {
        p_campaign: campaignId, p_character: characterId, p_modifier: req.modifier, p_label: req.label, p_advantage: req.advantage,
        ...(req.manual ? { p_hope: req.manual.hope, p_fear: req.manual.fear, p_adv: req.manual.adv ?? null } : {}),
        ...(req.reaction ? { p_reaction: true } : {}),
      })
      fail(error)
      return data as Roll
    },
    async rollDice(campaignId, characterId, req) {
      const { data, error } = await sb.rpc('roll_dice', {
        p_campaign: campaignId, p_character: characterId, p_label: req.label, p_groups: req.groups, p_bonus: req.bonus,
        p_kind: req.kind, p_type: req.kind === 'damage' ? (req.type ?? 'phy') : null, p_crit: !!req.crit, p_manual: req.manualSum ?? null, p_group: req.groupId ?? null,
      })
      fail(error)
      return data as Roll
    },
    async rollPool(campaignId, characterId, req) {
      const { data, error } = await sb.rpc('roll_pool', {
        p_campaign: campaignId, p_character: characterId, p_label: req.label, p_dice: req.dice, p_cut: req.cut, p_type: req.type,
      })
      fail(error)
      return data as Roll
    },
    async rollKob(campaignId, characterId, req) {
      const { data, error } = await sb.rpc('roll_kob', {
        p_campaign: campaignId, p_character: characterId, p_label: req.label, p_sides: req.sides, p_target: req.target,
        p_half: !!req.half, p_magic: !!req.magic, p_bonus: req.bonus ?? 0, p_tokens: req.tokens ?? 0, p_help: req.help ?? 0, p_penalty: req.penalty ?? 0,
        p_stat: req.stat ?? '', p_mode: req.mode ?? 'avventata', p_gain: req.gain ?? 1, p_token_value: req.tokenValue ?? 1,
      })
      fail(error)
      return data as Roll
    },
    async listKobEntries(campaignId) {
      const { data, error } = await sb.from('kob_entries').select('*').eq('campaign_id', campaignId).order('created_at')
      fail(error)
      return (data ?? []) as KobEntryRow[]
    },
    async addKobEntry(campaignId, e) {
      const { data: s } = await sb.auth.getSession()
      const { data, error } = await sb.from('kob_entries').insert({ campaign_id: campaignId, kind: e.kind, slot: e.slot ?? '', text: e.text ?? '', data: e.data ?? {}, author_id: e.anonymous ? null : s.session?.user.id }).select('*').single()
      fail(error)
      return data as KobEntryRow
    },
    async updateKobEntry(id, p) {
      const { error } = await sb.from('kob_entries').update({ ...p, updated_at: new Date().toISOString() }).eq('id', id)
      fail(error)
    },
    async deleteKobEntry(id) { const { error } = await sb.from('kob_entries').delete().eq('id', id); fail(error) },
    async rollCoin(campaignId, characterId, req) {
      const { data, error } = await sb.rpc('roll_coin', { p_campaign: campaignId, p_character: characterId, p_label: req.label, p_fatal: req.fatal })
      fail(error)
      return data as Roll
    },
    async getTableState(campaignId) {
      const { data, error } = await sb.from('table_state').select('data').eq('campaign_id', campaignId).maybeSingle()
      fail(error)
      return (data?.data as Record<string, unknown>) ?? null
    },
    async saveTableState(campaignId, d) {
      const { error } = await sb.from('table_state').upsert({ campaign_id: campaignId, data: d, updated_at: new Date().toISOString() })
      fail(error)
    },
    async getShip(campaignId) {
      const { data, error } = await sb.from('ws_ships').select('data').eq('campaign_id', campaignId).maybeSingle()
      fail(error)
      return (data?.data as Record<string, unknown>) ?? null
    },
    async saveShip(campaignId, d) {
      const { error } = await sb.from('ws_ships').upsert({ campaign_id: campaignId, data: d, updated_at: new Date().toISOString() })
      fail(error)
    },
    async getWsGm(campaignId) {
      const { data, error } = await sb.from('ws_gm').select('data').eq('campaign_id', campaignId).maybeSingle()
      fail(error)
      return (data?.data as Record<string, unknown>) ?? null
    },
    async saveWsGm(campaignId, d) {
      const { error } = await sb.from('ws_gm').upsert({ campaign_id: campaignId, data: d, updated_at: new Date().toISOString() })
      fail(error)
    },
    async listGameContent(game, kind) {
      let q = sb.from('game_content').select('kind, id, data').eq('game', game)
      if (kind) q = q.eq('kind', kind)
      const { data, error } = await q
      fail(error)
      return (data ?? []) as { kind: string; id: string; data: any }[]
    },
    async listGmNotes(campaignId) {
      const { data, error } = await sb.from('gm_notes').select('*').eq('campaign_id', campaignId).order('updated_at', { ascending: false })
      fail(error)
      return (data ?? []) as GmNote[]
    },
    async saveGmNote(campaignId, n) {
      const { id, ...row } = n
      const q = id
        ? sb.from('gm_notes').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id)
        : sb.from('gm_notes').insert({ ...row, campaign_id: campaignId })
      const { data, error } = await q.select().single()
      fail(error)
      return data as GmNote
    },
    async deleteGmNote(id) { const { error } = await sb.from('gm_notes').delete().eq('id', id); fail(error) },
    async listSessions(campaignId) {
      const from = new Date(Date.now() - 6 * 3600e3).toISOString()
      const { data, error } = await sb.from('sessions').select('*, votes:session_votes(user_id, vote)').eq('campaign_id', campaignId).gte('starts_at', from).order('starts_at')
      fail(error)
      return (data ?? []) as GameSession[]
    },
    async proposeSession(campaignId, startsAt) {
      const { error } = await sb.from('sessions').insert({ campaign_id: campaignId, starts_at: startsAt })
      fail(error)
    },
    async fixSession(campaignId, startsAt) {
      const { error } = await sb.from('sessions').insert({ campaign_id: campaignId, starts_at: startsAt, confirmed: true })
      fail(error)
      void gsync(campaignId)
    },
    async confirmSession(s) {
      const from = new Date(Date.now() - 6 * 3600e3).toISOString()
      const { error } = await sb.from('sessions').update({ confirmed: true }).eq('id', s.id)
      fail(error)
      const { error: e2 } = await sb.from('sessions').delete().eq('campaign_id', s.campaign_id).neq('id', s.id).eq('confirmed', false).gte('starts_at', from)
      fail(e2)
      // i calendari Google collegati si aggiornano da soli
      void gsync(s.campaign_id)
    },
    async deleteSession(id) {
      const { data, error } = await sb.from('sessions').delete().eq('id', id).select('campaign_id').maybeSingle()
      fail(error)
      if (data?.campaign_id) void gsync(data.campaign_id)
    },
    async voteSession(id, vote) {
      const uid = (await sb.auth.getUser()).data.user?.id
      const { error } = vote
        ? await sb.from('session_votes').upsert({ session_id: id, user_id: uid, vote, updated_at: new Date().toISOString() })
        : await sb.from('session_votes').delete().eq('session_id', id).eq('user_id', uid!)
      fail(error)
      if (vote === 'si') {
        const { data } = await sb.from('sessions').select('confirmed, campaign_id').eq('id', id).maybeSingle()
        if (data?.confirmed) { void gsync(data.campaign_id); return true }
      }
      void gsync()
      return false
    },
    async listUpcomingSessions() {
      const { data, error } = await sb.from('sessions').select('id, campaign_id, starts_at, campaigns(name, game)').eq('confirmed', true).gte('starts_at', new Date().toISOString()).order('starts_at')
      fail(error)
      return (data ?? []).map((x: any) => ({ id: x.id, campaign_id: x.campaign_id, starts_at: x.starts_at, campaign_name: x.campaigns?.name ?? '', game: x.campaigns?.game ?? 'daggerheart' }))
    },
    async calendarUrl(regenerate = false) {
      const { data, error } = await sb.rpc('my_calendar_token', { p_regenerate: regenerate })
      fail(error)
      return `${url}/functions/v1/calendario/${data}.ics`
    },
    async googleStatus() {
      const { data, error } = await sb.functions.invoke('google-calendar/status', { method: 'POST' })
      if (error) return { configured: false, linked: false, email: null }
      return data
    },
    async googleConnectUrl() {
      const { data, error } = await sb.functions.invoke('google-calendar/start', { method: 'POST' })
      if (error || !data?.url) throw new Error(data?.error ?? 'Non riesco a contattare Google.')
      return data.url
    },
    async googleUnlink() {
      const { error } = await sb.functions.invoke('google-calendar/unlink', { method: 'POST' })
      if (error) throw new Error('Non riesco a scollegare Google.')
    },
    googleSync: gsync,
    async listNotifications() {
      const { data, error } = await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(60)
      fail(error)
      return (data ?? []) as AppNotification[]
    },
    async readNotifications(ids) {
      let q = sb.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null)
      if (ids) q = q.in('id', ids)
      const { error } = await q
      fail(error)
    },
    async clearNotifications() {
      const uid = (await sb.auth.getUser()).data.user?.id
      const { error } = await sb.from('notifications').delete().eq('user_id', uid!)
      fail(error)
    },
    onNotifications(cb) {
      let ch: ReturnType<typeof sb.channel> | null = null, gone = false
      sb.auth.getUser().then(({ data }) => {
        if (gone || !data.user) return
        ch = sb.channel(`notifs:${data.user.id}:${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${data.user.id}` }, () => cb())
          .subscribe()
      })
      return () => { gone = true; if (ch) sb.removeChannel(ch) }
    },
    async listHandouts(campaignId) {
      const { data, error } = await sb.from('handouts').select('*').eq('campaign_id', campaignId).order('created_at', { ascending: false })
      fail(error)
      return (data ?? []) as Handout[]
    },
    async saveHandout(campaignId, h) {
      const { id, ...row } = h
      const q = id
        ? sb.from('handouts').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id)
        : sb.from('handouts').insert({ ...row, campaign_id: campaignId })
      const { data, error } = await q.select().single()
      fail(error)
      return data as Handout
    },
    async deleteHandout(h) {
      const { error } = await sb.from('handouts').delete().eq('id', h.id)
      fail(error)
      const i = h.image_url?.indexOf('/campaign-media/') ?? -1
      if (i >= 0) await sb.storage.from('campaign-media').remove([decodeURIComponent(h.image_url!.slice(i + '/campaign-media/'.length))])
    },
    async setSpotlight(campaignId, target, reset = false) {
      const { data, error } = await sb.rpc('set_spotlight', { p_campaign: campaignId, p_target: target, p_reset: reset })
      fail(error)
      return data as Spotlight
    },
    async listPlayerNotes(campaignId) {
      const { data, error } = await sb.from('player_notes').select('*').eq('campaign_id', campaignId).order('updated_at', { ascending: false })
      fail(error)
      return (data ?? []) as PlayerNote[]
    },
    async savePlayerNote(campaignId, n) {
      const { id, ...row } = n
      const q = id
        ? sb.from('player_notes').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id)
        : sb.from('player_notes').insert({ ...row, campaign_id: campaignId })
      const { data, error } = await q.select().single()
      fail(error)
      return data as PlayerNote
    },
    async deletePlayerNote(id) { const { error } = await sb.from('player_notes').delete().eq('id', id); fail(error) },
    async getEncounterView(campaignId) {
      const { data, error } = await sb.from('encounter_view').select('encounter_id, name, foes, updated_at').eq('campaign_id', campaignId).maybeSingle()
      fail(error)
      return (data ?? null) as EncounterView | null
    },
    async saveEncounterView(campaignId, v) {
      const { error } = await sb.from('encounter_view').upsert({ campaign_id: campaignId, encounter_id: v.encounter_id, name: v.name, foes: v.foes, updated_at: new Date().toISOString() })
      fail(error)
    },
    async listEncounters(campaignId) {
      const { data, error } = await sb.from('encounters').select('*').eq('campaign_id', campaignId).order('updated_at', { ascending: false })
      fail(error)
      return (data ?? []) as Encounter[]
    },
    async saveEncounter(campaignId, e) {
      const { id, ...row } = e
      const q = id
        ? sb.from('encounters').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id)
        : sb.from('encounters').insert({ ...row, campaign_id: campaignId })
      const { data, error } = await q.select().single()
      fail(error)
      return data as Encounter
    },
    async deleteEncounter(id) { const { error } = await sb.from('encounters').delete().eq('id', id); fail(error) },
    async listCustomAdversaries() {
      const { data, error } = await sb.from('custom_adversaries').select('id, data').order('created_at')
      fail(error)
      return (data ?? []).map((r: any) => ({ ...r.data, id: r.id, custom: true })) as Adversary[]
    },
    async saveCustomAdversary(a) {
      const { id, ...rest } = a
      const isNew = !id || !/^[0-9a-f-]{36}$/.test(id)
      const q = isNew
        ? sb.from('custom_adversaries').insert({ data: rest })
        : sb.from('custom_adversaries').update({ data: rest, updated_at: new Date().toISOString() }).eq('id', id)
      const { data, error } = await q.select('id, data').single()
      fail(error)
      return { ...(data as any).data, id: (data as any).id, custom: true } as Adversary
    },
    async deleteCustomAdversary(id) { const { error } = await sb.from('custom_adversaries').delete().eq('id', id); fail(error) },
    async listCampaignHomebrew(campaignId) {
      const { data, error } = await sb.from('campaign_homebrew').select('id, data').eq('campaign_id', campaignId).order('created_at')
      fail(error)
      return (data ?? []).map((r: any) => ({ ...r.data, id: r.id })) as Homebrew[]
    },
    async saveCampaignHomebrew(campaignId, h) {
      const { id, ...rest } = h
      const isNew = !id || !/^[0-9a-f-]{36}$/.test(id)
      const q = isNew
        ? sb.from('campaign_homebrew').insert({ campaign_id: campaignId, data: rest })
        : sb.from('campaign_homebrew').update({ data: rest, updated_at: new Date().toISOString() }).eq('id', id)
      const { data, error } = await q.select('id, data').single()
      fail(error)
      return { ...(data as any).data, id: (data as any).id } as Homebrew
    },
    async deleteCampaignHomebrew(id) { const { error } = await sb.from('campaign_homebrew').delete().eq('id', id); fail(error) },
    async listCountdowns(campaignId) {
      const { data, error } = await sb.from('countdowns').select('*').eq('campaign_id', campaignId).order('sort').order('created_at')
      fail(error)
      return (data ?? []) as Countdown[]
    },
    async saveCountdown(campaignId, c) {
      const { id, ...row } = c
      const q = id
        ? sb.from('countdowns').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id)
        : sb.from('countdowns').insert({ ...row, campaign_id: campaignId })
      const { data, error } = await q.select().single()
      fail(error)
      return data as Countdown
    },
    async deleteCountdown(id) {
      const { error } = await sb.from('countdowns').delete().eq('id', id)
      fail(error)
    },
    async getActiveTag(campaignId) {
      const since = new Date(Date.now() - 3 * 3600_000).toISOString()
      const { data, error } = await sb.from('tag_teams').select('*').eq('campaign_id', campaignId).gte('created_at', since)
        .order('created_at', { ascending: false }).limit(1)
      fail(error)
      return (data?.[0] as TagTeam) ?? null
    },
    async tagOpen(characterId) { const { data, error } = await sb.rpc('tag_open', { p_char: characterId }); fail(error); return data as TagTeam },
    async tagJoin(tagId, characterId) { const { data, error } = await sb.rpc('tag_join', { p_tag: tagId, p_char: characterId }); fail(error); return data as TagTeam },
    async tagCancel(tagId) { const { error } = await sb.rpc('tag_cancel', { p_tag: tagId }); fail(error) },
    async tagSetDifficulty(tagId, difficulty) { const { error } = await sb.rpc('tag_set_difficulty', { p_tag: tagId, p_difficulty: difficulty }); fail(error) },
    async tagRoll(tagId, characterId, modifier, label, manual) {
      const { data, error } = await sb.rpc('tag_roll', { p_tag: tagId, p_char: characterId, p_modifier: modifier, p_label: label, p_hope: manual?.hope ?? null, p_fear: manual?.fear ?? null })
      fail(error); return data as Roll
    },
    async tagResolve(tagId, rollId) { const { data, error } = await sb.rpc('tag_resolve', { p_tag: tagId, p_roll: rollId }); fail(error); return data as TagTeam },
    async protectLife(fromId, toId) {
      const { error } = await sb.rpc('protect_life', { p_from: fromId, p_to: toId })
      fail(error)
    },
    async undoRoll(rollId, revert) {
      const { error } = await sb.rpc('undo_roll', { p_roll: rollId, p_revert: revert })
      fail(error)
    },
    async listRolls(campaignId, limit = 30) {
      const { data, error } = await sb.from('rolls').select('*').eq('campaign_id', campaignId).order('created_at', { ascending: false }).limit(limit)
      fail(error)
      return (data ?? []) as Roll[]
    },

    async listRecaps(campaignId) {
      const { data, error } = await sb.from('session_recaps').select('*').eq('campaign_id', campaignId)
        .order('number', { ascending: true, nullsFirst: false }).order('created_at')
      fail(error)
      return (data ?? []) as Recap[]
    },
    async saveRecap(campaignId, r) {
      const row = { number: r.number ?? null, title: r.title ?? '', played_on: r.played_on || null, body: r.body ?? '' }
      const q = r.id
        ? sb.from('session_recaps').update({ ...row, updated_at: new Date().toISOString() }).eq('id', r.id)
        : sb.from('session_recaps').insert({ ...row, campaign_id: campaignId })
      const { data, error } = await q.select().single()
      fail(error)
      return data as Recap
    },
    async deleteRecap(id) {
      const { error } = await sb.from('session_recaps').delete().eq('id', id)
      fail(error)
    },

    async listMedia(campaignId) {
      const { data, error } = await sb.from('campaign_media').select('*').eq('campaign_id', campaignId).order('sort').order('created_at')
      fail(error)
      return (data ?? []) as Media[]
    },
    async listMaps(campaignId) {
      const { data, error } = await sb.from('maps').select('*').eq('campaign_id', campaignId).order('created_at')
      fail(error)
      // bytea arriva come "\\x0a1b…": tengo solo l'esadecimale
      return ((data ?? []) as GameMap[]).map(m => ({ ...m, fog: typeof m.fog === 'string' ? m.fog.replace(/^\\x/, '') : null, walls: typeof m.walls === 'string' ? m.walls.replace(/^\\x/, '') : null, rooms: typeof m.rooms === 'string' ? m.rooms.replace(/^\\x/, '') : null }))
    },
    async addMap(campaignId, title, imageUrl) {
      const { data, error } = await sb.from('maps').insert({ campaign_id: campaignId, title, image_url: imageUrl }).select().single()
      fail(error)
      return { ...(data as GameMap), fog: null }
    },
    async updateMap(id, patch) {
      const p: Record<string, unknown> = { ...patch }
      if (typeof patch.fog === 'string') p.fog = '\\x' + patch.fog
      if (typeof patch.walls === 'string') p.walls = '\\x' + patch.walls
      if (typeof patch.rooms === 'string') p.rooms = '\\x' + patch.rooms
      const { error } = await sb.from('maps').update(p).eq('id', id)
      fail(error)
    },
    async setActiveMap(id) { const { error } = await sb.rpc('set_active_map', { p_map: id }); fail(error) },
    async deleteMap(m) {
      const { error } = await sb.from('maps').delete().eq('id', m.id)
      fail(error)
    },
    async listTokens(mapId) {
      const { data, error } = await sb.from('map_tokens').select('*').eq('map_id', mapId).order('label')
      fail(error)
      return (data ?? []) as MapToken[]
    },
    async addTokens(map, tokens) {
      if (!tokens.length) return
      const { error } = await sb.from('map_tokens').insert(tokens.map(t => ({ ...t, map_id: map.id, campaign_id: map.campaign_id })))
      fail(error)
    },
    async updateToken(id, patch) { const { error } = await sb.from('map_tokens').update(patch).eq('id', id); fail(error) },
    async moveToken(id, x, y, path) {
      // percorso: al massimo 60 punti, presi a intervalli regolari
      let pts = path ?? []
      if (pts.length > 120) { const step = pts.length / 2 / 60, out: number[] = []; for (let i = 0; i < 60; i++) { const k = Math.floor(i * step) * 2; out.push(pts[k], pts[k + 1]) } pts = out }
      const { error } = await sb.rpc('move_token_path', { p_token: id, p_x: x, p_y: y, p_path: pts })
      fail(error)
    },
    async deleteToken(id) { const { error } = await sb.from('map_tokens').delete().eq('id', id); fail(error) },
    mapLive(campaignId, h) {
      const ch = sb.channel(`map:${campaignId}`, { config: { broadcast: { self: false } } })
        .on('broadcast', { event: 'move' }, (p: any) => { const m = p.payload; if (m?.id) h.onMove(m.id, m.x, m.y) })
        .on('broadcast', { event: 'fog' }, (p: any) => { const m = p.payload; if (m?.map) h.onFog?.(m.map, m.hex) })
        .subscribe()
      return {
        send(id, x, y) { void ch.send({ type: 'broadcast', event: 'move', payload: { id, x, y } }) },
        sendFog(map, hex) { void ch.send({ type: 'broadcast', event: 'fog', payload: { map, hex } }) },
        close() { sb.removeChannel(ch) },
      }
    },
    async screenCode(campaignId, regenerate) {
      const { data, error } = await sb.rpc('screen_code', { p_campaign: campaignId, p_new: !!regenerate })
      fail(error)
      return data as string
    },
    async screenState(code) {
      const { data, error } = await sb.rpc('screen_state', { p_code: code })
      fail(error)
      if (!data) return null
      const st = data as ScreenState
      if (st.map) { st.map.fog = st.map.fog || null; st.map.walls = st.map.walls || null; st.map.rooms = st.map.rooms || null }
      return st
    },
    async addMedia(campaignId, items) {
      const { data, error } = await sb.from('campaign_media').insert(items.map(i => ({ ...i, campaign_id: campaignId }))).select()
      fail(error)
      return (data ?? []) as Media[]
    },
    async updateMedia(id, patch) {
      const { error } = await sb.from('campaign_media').update(patch).eq('id', id)
      fail(error)
    },
    async deleteMedia(m) {
      const { error } = await sb.from('campaign_media').delete().eq('id', m.id)
      fail(error)
      const marker = '/campaign-media/'
      const i = m.url?.indexOf(marker) ?? -1
      if (m.url && i >= 0) await sb.storage.from('campaign-media').remove([decodeURIComponent(m.url.slice(i + marker.length))])
    },
    async uploadMedia(campaignId, file, name) {
      const safe = name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80) || 'file'
      const path = `${campaignId}/${Date.now()}-${safe}`
      const { error } = await sb.storage.from('campaign-media').upload(path, file, { contentType: file.type, upsert: false, cacheControl: '31536000' })
      if (error && /exceeded|too large|maximum/i.test(error.message)) throw new Error('File troppo grande (massimo 50 MB).')
      if (error && /mime|type/i.test(error.message)) throw new Error('Formato non supportato.')
      fail(error)
      return sb.storage.from('campaign-media').getPublicUrl(path).data.publicUrl
    },

    subscribe(campaignId, h) {
      const ch = sb.channel(`campaign:${campaignId}:${Math.random().toString(36).slice(2)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'characters', filter: `campaign_id=eq.${campaignId}` }, (p: any) => {
          if (p.eventType === 'DELETE') h.onCharacterDelete?.(p.old.id)
          else h.onCharacter?.(p.new as Character)
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'campaigns', filter: `id=eq.${campaignId}` }, (p: any) => h.onCampaign?.(p.new as Campaign))
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rolls', filter: `campaign_id=eq.${campaignId}` }, (p: any) => h.onRoll?.(p.new as Roll))
        // le DELETE non si possono filtrare: arriva solo l'id, lo cerco nella lista locale
        .on('postgres_changes', { event: '*', schema: 'public', table: 'countdowns', filter: `campaign_id=eq.${campaignId}` }, () => h.onCountdowns?.())
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'countdowns' }, () => h.onCountdowns?.())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tag_teams', filter: `campaign_id=eq.${campaignId}` }, (p: any) => p.new?.id && h.onTag?.(p.new as TagTeam))
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rolls', filter: `campaign_id=eq.${campaignId}` }, (p: any) => h.onRollUpdate?.(p.new as Roll))
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'rolls' }, (p: any) => p.old?.id && h.onRollDelete?.(p.old.id))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'campaign_members', filter: `campaign_id=eq.${campaignId}` }, () => h.onMembers?.())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'session_recaps', filter: `campaign_id=eq.${campaignId}` }, () => h.onRecaps?.())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'campaign_media', filter: `campaign_id=eq.${campaignId}` }, () => h.onMedia?.())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'table_state', filter: `campaign_id=eq.${campaignId}` }, (p: any) => p.new?.data && h.onTableState?.(p.new.data))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions', filter: `campaign_id=eq.${campaignId}` }, () => h.onSessions?.())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'session_votes' }, () => h.onSessions?.())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'handouts', filter: `campaign_id=eq.${campaignId}` }, () => h.onHandouts?.())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'encounter_view', filter: `campaign_id=eq.${campaignId}` }, (p: any) => p.new?.campaign_id && h.onFoes?.(p.new as EncounterView))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'kob_entries', filter: `campaign_id=eq.${campaignId}` }, () => h.onKob?.())
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'kob_entries' }, () => h.onKob?.())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'maps', filter: `campaign_id=eq.${campaignId}` }, () => h.onMaps?.())
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'maps' }, () => h.onMaps?.())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'map_tokens', filter: `campaign_id=eq.${campaignId}` }, (p: any) => { if (p.eventType !== 'DELETE' && p.new?.id) h.onMapToken?.(p.new as MapToken) })
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'map_tokens' }, (p: any) => p.old?.id && h.onMapTokenDelete?.(p.old.id))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ws_ships', filter: `campaign_id=eq.${campaignId}` }, (p: any) => p.new?.data && h.onShip?.(p.new.data))
        .subscribe()
      return () => { sb.removeChannel(ch) }
    },
  }
}
