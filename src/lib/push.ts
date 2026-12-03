import type { Backend } from './types'

/*
 * Notifiche sul dispositivo.
 *  - Browser (computer, Android, iPhone con l'app aggiunta alla Home): web push con il service worker.
 *  - App Android: notifiche native (Firebase) tramite il plugin PushNotifications dell'APK.
 * Il server manda a tutti i dispositivi registrati della persona (funzione "push").
 */

const KEY = 'gc:push'
/** Diventa true quando l'APK con Firebase è pubblicato: prima di allora nell'app non proponiamo l'aggiornamento. */
const ANDROID_PUSH_READY = true
const cap = () => (window as any).Capacitor
export const inApp = () => !!cap()?.isNativePlatform?.()
const native = () => {
  if (!inApp()) return null
  const c = cap()
  // il plugin c'è solo negli APK nuovi
  if (!c.isPluginAvailable?.('PushNotifications')) return null
  return c.Plugins?.PushNotifications ?? c.registerPlugin?.('PushNotifications') ?? null
}

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
const webSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export type PushState = 'unsupported' | 'ios-install' | 'app-update' | 'denied' | 'off' | 'on'

export async function pushState(): Promise<PushState> {
  if (inApp()) {
    const p = native()
    if (!p) return ANDROID_PUSH_READY ? 'app-update' : 'unsupported'
    const s = await p.checkPermissions()
    if (s.receive === 'denied') return 'denied'
    return s.receive === 'granted' && localStorage.getItem(KEY) === 'on' ? 'on' : 'off'
  }
  if (!webSupported()) return isIOS() && !isStandalone() ? 'ios-install' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}

function label() {
  const ua = navigator.userAgent
  const dev = /iphone/i.test(ua) ? 'iPhone' : /ipad/i.test(ua) ? 'iPad' : /android/i.test(ua) ? 'Android' : /mac/i.test(ua) ? 'Mac' : /windows/i.test(ua) ? 'Windows' : /linux/i.test(ua) ? 'Linux' : 'Dispositivo'
  const br = inApp() ? 'app' : /edg\//i.test(ua) ? 'Edge' : /firefox/i.test(ua) ? 'Firefox' : /chrome|crios/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : 'browser'
  return `${dev}, ${br}`
}

function keyBytes(b64: string) {
  const t = b64.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4))
  return Uint8Array.from(bin, c => c.charCodeAt(0))
}

async function swReg() {
  const r = await navigator.serviceWorker.getRegistration()
  if (r) return r
  await navigator.serviceWorker.register('./sw.js')
  return navigator.serviceWorker.ready
}

let nativeListeners = false
function nativeToken(p: any): Promise<string> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Il telefono non ha risposto: riprova tra poco.')), 15000)
    let a: any, b: any
    Promise.resolve(p.addListener('registration', (x: { value: string }) => { clearTimeout(t); a?.remove?.(); b?.remove?.(); resolve(x.value) })).then((h: any) => { a = h })
    Promise.resolve(p.addListener('registrationError', (e: { error?: string }) => { clearTimeout(t); a?.remove?.(); b?.remove?.(); reject(new Error(e?.error || 'Registrazione non riuscita')) })).then((h: any) => { b = h })
    p.register()
  })
}

function listenTaps(p: any) {
  if (nativeListeners) return
  nativeListeners = true
  p.addListener('pushNotificationActionPerformed', (a: { notification?: { data?: { link?: string } } }) => openLink(a?.notification?.data?.link))
  // ad app aperta Android non mostra la notifica: la mostro io dentro l'app
  p.addListener('pushNotificationReceived', (n: { title?: string; body?: string; data?: { link?: string } }) => inAppBanner(n.title ?? 'GdR Companion', n.body ?? '', n.data?.link))
}

/** Avviso in alto dentro l'app, per le notifiche arrivate mentre è aperta. */
function inAppBanner(title: string, body: string, link?: string) {
  document.querySelector('.push-banner')?.remove()
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'push-banner'
  const t = document.createElement('b'); t.textContent = title
  const s = document.createElement('span'); s.textContent = body
  b.append(t, s)
  const close = () => { b.classList.add('out'); setTimeout(() => b.remove(), 300) }
  b.onclick = () => { openLink(link); close() }
  document.body.appendChild(b)
  try { navigator.vibrate?.(40) } catch { /* ignore */ }
  setTimeout(close, 6000)
}

function openLink(link?: string) {
  if (!link) return
  const i = link.indexOf('#')
  if (i >= 0) location.hash = link.slice(i)
}

/** L'indirizzo con cui questo dispositivo riceve le notifiche (per riconoscerlo nell'elenco). */
export async function thisDeviceEndpoint(): Promise<string | null> {
  if (inApp()) return localStorage.getItem(KEY) === 'on' ? localStorage.getItem(KEY + ':token') : null
  if (!webSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription())?.endpoint ?? null
}

/** Attiva le notifiche su questo dispositivo. */
export async function enablePush(be: Backend) {
  if (inApp()) {
    const p = native()
    if (!p) throw new Error('Serve la versione nuova dell’app.')
    let perm = await p.checkPermissions()
    if (perm.receive !== 'granted') perm = await p.requestPermissions()
    if (perm.receive !== 'granted') throw new Error('Permesso negato: puoi riattivarlo dalle impostazioni del telefono.')
    await p.createChannel?.({ id: 'gdr', name: 'Avvisi delle campagne', description: 'Sessioni, promemoria e novità delle tue campagne', importance: 4, visibility: 1, lights: true, vibration: true }).catch(() => {})
    listenTaps(p)
    const token = await nativeToken(p)
    await be.savePushSubscription('fcm', token, undefined, undefined, label())
    localStorage.setItem(KEY, 'on'); localStorage.setItem(KEY + ':token', token)
    return
  }
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Hai bloccato le notifiche: riattivale dalle impostazioni del browser.' : 'Notifiche non attivate.')
  const key = await be.pushPublicKey()
  if (!key) throw new Error('Servizio notifiche non disponibile, riprova più tardi.')
  const reg = await swReg()
  let sub = await reg.pushManager.getSubscription()
  if (sub) {
    // se la chiave del server è cambiata, rifaccio l'iscrizione
    const k = sub.options?.applicationServerKey
    const same = k && btoa(String.fromCharCode(...new Uint8Array(k))) === btoa(String.fromCharCode(...keyBytes(key)))
    if (!same) { await sub.unsubscribe().catch(() => {}); sub = null }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) })
  const j = sub.toJSON()
  await be.savePushSubscription('web', sub.endpoint, j.keys?.p256dh, j.keys?.auth, label())
  localStorage.setItem(KEY, 'on')
}

export async function disablePush(be: Backend) {
  localStorage.setItem(KEY, 'off')
  if (inApp()) {
    const tok = localStorage.getItem(KEY + ':token')
    if (tok) await be.deletePushSubscription(tok).catch(() => {})
    await native()?.unregister?.().catch(() => {})
    return
  }
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (sub) { await be.deletePushSubscription(sub.endpoint).catch(() => {}); await sub.unsubscribe().catch(() => {}) }
}

/** All'avvio: rinnova la registrazione (i token cambiano) e gestisce il tocco sulle notifiche. */
export async function initPush(be: Backend) {
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'open') openLink(e.data.link) })
    }
    if (inApp()) {
      const p = native()
      if (!p) return
      listenTaps(p)
      if (localStorage.getItem(KEY) !== 'on') return
      const perm = await p.checkPermissions()
      if (perm.receive !== 'granted') return
      const token = await nativeToken(p)
      await be.savePushSubscription('fcm', token, undefined, undefined, label())
      localStorage.setItem(KEY + ':token', token)
      return
    }
    if (!webSupported() || Notification.permission !== 'granted') return
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    if (sub) { const j = sub.toJSON(); await be.savePushSubscription('web', sub.endpoint, j.keys?.p256dh, j.keys?.auth, label()) }
  } catch { /* niente: riproverà al prossimo avvio */ }
}

/** Tipi di avviso che si possono spegnere (la campanella li mostra comunque). */
export const PUSH_KINDS: { k: string; label: string }[] = [
  { k: 'sessione', label: 'Sessione fissata' },
  { k: 'data', label: 'Nuove date proposte' },
  { k: 'voto', label: 'Chi risponde alle date (per il master)' },
  { k: 'promemoria', label: 'Promemoria prima di giocare' },
  { k: 'annullata', label: 'Sessione annullata' },
  { k: 'materiale', label: 'Nuovo materiale condiviso' },
  { k: 'resoconto', label: 'Resoconti delle sessioni' },
  { k: 'appunto', label: 'Appunti condivisi' },
  { k: 'personaggio', label: 'Il master ti assegna un personaggio' },
]
