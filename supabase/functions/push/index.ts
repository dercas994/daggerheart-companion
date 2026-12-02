// Notifiche sui dispositivi: ogni notifica della campanella parte anche verso i browser
// (web push, anche iPhone con l'app aggiunta alla Home) e verso l'app Android (Firebase).
//   POST { action: 'key' }          → { key } chiave pubblica VAPID (creata alla prima richiesta)
//   POST { action: 'test' }         → manda una notifica di prova ai miei dispositivi (token utente)
//   POST { id }  + x-push-secret    → chiamata dal trigger su public.notifications
// Le chiavi VAPID le genera questa funzione e restano nel database (tabella push_private).
// Per l'app Android serve il segreto FCM_SERVICE_ACCOUNT (JSON dell'account di servizio Firebase).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { generateVapid, sendWebPush, type VapidKeys } from './webpush.ts'

const APP = 'https://dercas994.github.io/gdr-companion/'
const URL_ = Deno.env.get('SUPABASE_URL')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const FCM_SA = Deno.env.get('FCM_SERVICE_ACCOUNT') ?? ''

const db = createClient(URL_, SERVICE, { auth: { persistSession: false } })
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info, x-push-secret', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function priv(key: string) {
  const { data, error } = await db.from('push_private').select('value').eq('key', key).maybeSingle()
  if (error) throw new Error('push_private: ' + error.message)
  return (data?.value as string | undefined) ?? null
}

let vapid: VapidKeys | null = null
async function keys() {
  if (vapid) return vapid
  let pub = await priv('vapid_public'), pri = await priv('vapid_private_jwk')
  if (!pub || !pri) {
    const k = await generateVapid()
    // se due richieste arrivano insieme vince la prima scritta
    const { error } = await db.from('push_private').upsert([{ key: 'vapid_public', value: k.publicKey }, { key: 'vapid_private_jwk', value: k.privateJwk }], { onConflict: 'key', ignoreDuplicates: true })
    if (error) throw new Error('push_private: ' + error.message)
    pub = await priv('vapid_public'); pri = await priv('vapid_private_jwk')
  }
  if (!pub || !pri) throw new Error('chiavi VAPID non disponibili')
  vapid = { publicKey: pub, privateJwk: pri }
  return vapid
}

/* --- Firebase (app Android) --- */
let fcmTok: { token: string; exp: number } | null = null
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer)
  let s = ''; bytes.forEach(x => s += String.fromCharCode(x))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
async function fcmAccess(sa: { client_email: string; private_key: string }) {
  if (fcmTok && fcmTok.exp > Date.now() + 60_000) return fcmTok.token
  const now = Math.floor(Date.now() / 1000)
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const body = b64url(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }))
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${body}`))
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${body}.${b64url(sig)}` }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error('FCM token: ' + JSON.stringify(j))
  fcmTok = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 }
  return fcmTok.token
}

interface Msg { title: string; body: string; link: string; tag: string }
interface Sub { id: string; kind: 'web' | 'fcm'; endpoint: string; p256dh: string | null; auth: string | null }

/** Manda a un dispositivo. Restituisce 'ok', 'gone' (da cancellare) o 'err'. */
async function deliver(s: Sub, m: Msg): Promise<'ok' | 'gone' | 'err'> {
  if (s.kind === 'web') {
    try {
      const r = await sendWebPush({ endpoint: s.endpoint, p256dh: s.p256dh!, auth: s.auth! }, JSON.stringify(m), await keys(), 'mailto:gdr-companion@users.noreply.github.com')
      if (r.ok) return 'ok'
      console.log('web push', r.status, (await r.text()).slice(0, 300))
      return r.status === 404 || r.status === 410 ? 'gone' : 'err'
    } catch (e) { console.log('web push', (e as Error).message); return 'err' }
  }
  if (!FCM_SA) return 'err'
  try {
    const sa = JSON.parse(FCM_SA)
    const tok = await fcmAccess(sa)
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: {
        token: s.endpoint,
        notification: { title: m.title, body: m.body },
        data: { link: m.link, tag: m.tag },
        android: { priority: 'high', collapse_key: m.tag.slice(0, 60), notification: { channel_id: 'gdr', color: '#7C5CE0', tag: m.tag, default_sound: true } },
      } }),
    })
    if (r.ok) return 'ok'
    const t = await r.text()
    console.log('fcm', r.status, t)
    return r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(t) && /registration|token/i.test(t) ? 'gone' : 'err'
  } catch (e) { console.log('fcm', (e as Error).message); return 'err' }
}

async function sendTo(userId: string, m: Msg) {
  const { data: subs } = await db.from('push_subscriptions').select('id, kind, endpoint, p256dh, auth').eq('user_id', userId)
  let ok = 0
  for (const s of (subs ?? []) as Sub[]) {
    const r = await deliver(s, m)
    if (r === 'ok') { ok++; await db.from('push_subscriptions').update({ last_ok: new Date().toISOString() }).eq('id', s.id) }
    if (r === 'gone') await db.from('push_subscriptions').delete().eq('id', s.id)
  }
  return { sent: ok, devices: subs?.length ?? 0 }
}

Deno.serve(async req => {
  try { return await handle(req) } catch (e) { console.log('push', (e as Error).message); return json({ error: (e as Error).message }, 500) }
})

async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  let body: Record<string, unknown> = {}
  try { body = await req.json() } catch { /* vuoto */ }

  if (body.action === 'key') return json({ key: (await keys()).publicKey })

  if (body.action === 'test') {
    const tok = req.headers.get('Authorization')?.replace(/^Bearer /, '')
    const { data } = tok ? await db.auth.getUser(tok) : { data: { user: null } }
    if (!data.user) return json({ error: 'Accesso richiesto' }, 401)
    const delay = Math.min(Math.max(Number(body.delay) || 0, 0), 15)
    if (delay) await new Promise(r => setTimeout(r, delay * 1000))
    const r = await sendTo(data.user.id, { title: 'Le notifiche funzionano!', body: 'Da ora gli avvisi delle tue campagne arrivano anche qui.', link: APP, tag: 'test' })
    return json(r)
  }

  // dal trigger
  const secret = await priv('hook_secret')
  if (!secret || req.headers.get('x-push-secret') !== secret) return json({ error: 'non autorizzato' }, 401)
  const id = String(body.id ?? '')
  const { data: n } = await db.from('notifications').select('id, user_id, campaign_id, kind, title, body, link, ref, pushed_at, created_at').eq('id', id).maybeSingle()
  if (!n || n.pushed_at) return json({ skipped: true })
  await db.from('notifications').update({ pushed_at: new Date().toISOString() }).eq('id', n.id)
  const { data: prof } = await db.from('profiles').select('push_off').eq('id', n.user_id).maybeSingle()
  if ((prof?.push_off ?? []).includes(n.kind)) return json({ skipped: 'off' })
  let camp = ''
  if (n.campaign_id) { const { data: c } = await db.from('campaigns').select('name').eq('id', n.campaign_id).maybeSingle(); camp = c?.name ?? '' }
  const text = [camp, n.body].filter(Boolean).join(': ')
  const r = await sendTo(n.user_id, { title: n.title, body: text, link: APP + (n.link || '#/'), tag: `${n.kind}-${n.ref ?? n.id}` })
  return json(r)
}
