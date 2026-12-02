// Collegamento a Google Calendar. L'app crea nell'account Google dell'utente un calendario
// "GdR Companion" e ci tiene allineate le sessioni confermate delle sue campagne.
//   POST /status   → { configured, linked, email }
//   POST /start    → { url } da aprire per dare il permesso a Google
//   GET  /callback → ritorno da Google: salva il collegamento e torna all'app
//   POST /sync     { campaign_id? } → riallinea i calendari (dei membri della campagna, o il mio)
//   POST /unlink   → toglie il calendario e il collegamento
// Le chiamate dall'app portano il token dell'utente (Authorization: Bearer …).
import { createClient } from 'npm:@supabase/supabase-js@2'

const APP = 'https://dercas994.github.io/gdr-companion/'
const URL_ = Deno.env.get('SUPABASE_URL')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID') ?? ''
const CLIENT_SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET') ?? ''
const REDIRECT = `${URL_}/functions/v1/google-calendar/callback`
// solo i calendari creati dall'app, più l'email per mostrare quale account è collegato
const SCOPE = 'openid email https://www.googleapis.com/auth/calendar.app.created'
const GAME: Record<string, string> = { daggerheart: 'Daggerheart', wildsea: 'The Wildsea', totem: 'Totem', kob: 'Kids on Brooms' }
const CAL = 'https://www.googleapis.com/calendar/v3'

const db = createClient(URL_, SERVICE, { auth: { persistSession: false } })
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' }
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const back = (q: string) => new Response(null, { status: 302, headers: { Location: `${APP}#/?google=${q}` } })

async function who(req: Request) {
  const tok = req.headers.get('Authorization')?.replace(/^Bearer /, '')
  if (!tok) return null
  const { data } = await db.auth.getUser(tok)
  return data.user ?? null
}

async function token(form: Record<string, string>) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...form }) })
  const j = await r.json()
  if (!r.ok) throw Object.assign(new Error(j.error_description || j.error || 'token'), { code: j.error })
  return j as { access_token: string; refresh_token?: string; id_token?: string }
}

async function gcal(access: string, method: string, path: string, body?: unknown) {
  const r = await fetch(CAL + path, { method, headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  if (r.status === 204) return { ok: true, status: 204, data: null }
  const data = await r.json().catch(() => null)
  return { ok: r.ok, status: r.status, data }
}

type Desired = { session_id: string; starts_at: string; campaign_id: string; campaign_name: string; game: string; is_gm: boolean }
function eventOf(s: Desired) {
  const start = new Date(s.starts_at), end = new Date(start.getTime() + 4 * 3600e3)
  const link = `${APP}#/c/${s.campaign_id}/calendario`
  return {
    summary: `${s.campaign_name} (${GAME[s.game] ?? 'GdR'})`,
    description: `${s.is_gm ? 'Fai da master.' : 'Sessione di gioco.'}\nApri la campagna: ${link}`,
    start: { dateTime: start.toISOString(), timeZone: 'Europe/Rome' },
    end: { dateTime: end.toISOString(), timeZone: 'Europe/Rome' },
    source: { title: 'GdR Companion', url: link },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 120 }] },
  }
}

/** Mette il calendario Google di un utente in pari con le sue sessioni confermate. */
async function syncUser(userId: string) {
  const { data: link } = await db.from('google_links').select('*').eq('user_id', userId).maybeSingle()
  if (!link) return
  let access: string
  try { access = (await token({ grant_type: 'refresh_token', refresh_token: link.refresh_token })).access_token }
  catch (e) {
    console.error('refresh token', (e as Error).message)
    // permesso tolto da Google: il collegamento non vale più
    if ((e as { code?: string }).code === 'invalid_grant') { await db.from('google_events').delete().eq('user_id', userId); await db.from('google_links').delete().eq('user_id', userId) }
    return
  }
  const cal = encodeURIComponent(link.calendar_id)
  const { data: want, error: werr } = await db.rpc('google_desired', { p_user: userId })
  if (werr) console.error('google_desired', werr.message)
  const { data: have } = await db.from('google_events').select('*').eq('user_id', userId)
  const wanted = new Map(((want ?? []) as Desired[]).map(s => [s.session_id, s]))
  for (const e of (have ?? []) as { session_id: string; event_id: string }[]) {
    if (wanted.has(e.session_id)) continue
    await gcal(access, 'DELETE', `/calendars/${cal}/events/${encodeURIComponent(e.event_id)}`)
    await db.from('google_events').delete().eq('user_id', userId).eq('session_id', e.session_id)
  }
  const had = new Map(((have ?? []) as { session_id: string; event_id: string }[]).map(e => [e.session_id, e.event_id]))
  for (const [sid, s] of wanted) {
    const ev = eventOf(s)
    const old = had.get(sid)
    if (old) {
      const r = await gcal(access, 'PATCH', `/calendars/${cal}/events/${encodeURIComponent(old)}`, ev)
      if (r.ok) continue
      if (r.status === 404 && (r.data as { error?: { message?: string } })?.error?.message?.includes('calendar')) return
    }
    const r = await gcal(access, 'POST', `/calendars/${cal}/events`, ev)
    if (r.ok) {
      const { error } = await db.from('google_events').upsert({ user_id: userId, session_id: sid, event_id: (r.data as { id: string }).id })
      if (error) console.error('google_events upsert', error.message)
    } else console.error('evento non creato', r.status, JSON.stringify(r.data).slice(0, 500))
    if (!r.ok && r.status === 404) {
      // il calendario è stato cancellato da Google: lo ricreo e riparto
      const c = await gcal(access, 'POST', '/calendars', { summary: 'GdR Companion', timeZone: 'Europe/Rome' })
      if (c.ok) { await db.from('google_links').update({ calendar_id: (c.data as { id: string }).id }).eq('user_id', userId); await db.from('google_events').delete().eq('user_id', userId); return syncUser(userId) }
      return
    }
  }
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const path = new URL(req.url).pathname
  const configured = !!(CLIENT_ID && CLIENT_SECRET)

  if (path.endsWith('/callback')) {
    const u = new URL(req.url)
    const state = u.searchParams.get('state') ?? '', code = u.searchParams.get('code')
    if (!configured) return back('errore')
    if (!code) return back('annullato')
    const { data: st } = await db.from('google_oauth_states').delete().eq('state', state).select().maybeSingle()
    if (!st || Date.now() - Date.parse(st.created_at) > 20 * 60e3) return back('scaduto')
    try {
      const t = await token({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT })
      const { data: old } = await db.from('google_links').select('*').eq('user_id', st.user_id).maybeSingle()
      const refresh = t.refresh_token ?? old?.refresh_token
      if (!refresh) return back('errore')
      let email: string | null = null
      try { email = JSON.parse(atob(t.id_token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email ?? null } catch { /* niente email */ }
      let calId = old?.calendar_id as string | undefined
      if (calId) { const chk = await gcal(t.access_token, 'GET', `/calendars/${encodeURIComponent(calId)}`); if (!chk.ok) calId = undefined }
      if (!calId) {
        const c = await gcal(t.access_token, 'POST', '/calendars', { summary: 'GdR Companion', description: 'Le sessioni delle tue campagne', timeZone: 'Europe/Rome' })
        if (!c.ok) return back('errore')
        calId = (c.data as { id: string }).id
        await db.from('google_events').delete().eq('user_id', st.user_id)
        // un calendario appena creato a volte non accetta subito eventi: aspetto un attimo
        await new Promise(r => setTimeout(r, 2500))
      }
      await db.from('google_links').upsert({ user_id: st.user_id, refresh_token: refresh, calendar_id: calId, google_email: email })
      await syncUser(st.user_id)
      return back('ok')
    } catch { return back('errore') }
  }

  // controllo pubblico: dice solo se le credenziali Google ci sono, non le mostra
  if (path.endsWith('/health')) return json({ configured })

  const user = await who(req)
  if (!user) return json({ error: 'Devi essere entrato.' }, 401)

  if (path.endsWith('/status')) {
    const { data } = await db.from('google_links').select('google_email').eq('user_id', user.id).maybeSingle()
    return json({ configured, linked: !!data, email: data?.google_email ?? null })
  }
  if (!configured) return json({ error: 'Il collegamento a Google non è ancora attivo.' }, 400)

  if (path.endsWith('/start')) {
    const state = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '')
    await db.from('google_oauth_states').insert({ state, user_id: user.id })
    const q = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: REDIRECT, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state })
    return json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` })
  }

  if (path.endsWith('/sync')) {
    const body = await req.json().catch(() => ({})) as { campaign_id?: string }
    if (body.campaign_id) {
      const { data: me } = await db.from('campaign_members').select('user_id').eq('campaign_id', body.campaign_id).eq('user_id', user.id).maybeSingle()
      if (!me) { console.error('sync rifiutato', body.campaign_id, user.id); return json({ error: 'Non sei in questa campagna.' }, 403) }
      const { data: ms } = await db.from('campaign_members').select('user_id').eq('campaign_id', body.campaign_id)
      const ids = (ms ?? []).map(m => m.user_id)
      const { data: linked } = await db.from('google_links').select('user_id').in('user_id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000'])
      for (const l of linked ?? []) await syncUser(l.user_id)
    } else await syncUser(user.id)
    return json({ ok: true })
  }

  if (path.endsWith('/unlink')) {
    const { data: link } = await db.from('google_links').select('*').eq('user_id', user.id).maybeSingle()
    if (link) {
      try {
        const t = await token({ grant_type: 'refresh_token', refresh_token: link.refresh_token })
        await gcal(t.access_token, 'DELETE', `/calendars/${encodeURIComponent(link.calendar_id)}`)
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(link.refresh_token)}`, { method: 'POST' })
      } catch { /* già scollegato da Google */ }
      await db.from('google_events').delete().eq('user_id', user.id)
      await db.from('google_links').delete().eq('user_id', user.id)
    }
    return json({ ok: true })
  }
  return json({ error: 'Percorso sconosciuto' }, 404)
})
