// Service worker minimale: rete prima di tutto, cache solo come riserva offline.
// Le pagine si chiedono sempre al server (niente cache HTTP), così una nuova
// versione del sito arriva subito invece di restare bloccati su quella vecchia.
const CACHE = 'dh-shell-v2'
self.addEventListener('install', () => { self.skipWaiting() })
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('sw.js')
  const net = isPage ? fetch(req, { cache: 'no-store' }) : fetch(req)
  e.respondWith(
    net.then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(isPage ? url.pathname : req, copy)) }
      return res
    }).catch(() => caches.match(isPage ? url.pathname : req).then(r => r || caches.match(req)))
  )
})

// Notifiche push (mandate dalla funzione "push" del server)
self.addEventListener('push', e => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data ? e.data.text() : '' } }
  const scope = self.registration.scope
  e.waitUntil(self.registration.showNotification(d.title || 'GdR Companion', {
    body: d.body || '',
    icon: scope + 'icon-192.png',
    badge: scope + 'badge-96.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { link: d.link || scope },
  }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const link = (e.notification.data && e.notification.data.link) || self.registration.scope
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const mine = list.find(c => c.url.startsWith(self.registration.scope))
    if (mine) { mine.postMessage({ type: 'open', link }); return mine.focus() }
    return self.clients.openWindow(link)
  }))
})
