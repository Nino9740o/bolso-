/* Bolso service worker: funciona offline e mostra lembretes */
const V = 'bolso-v1.1.0';
const SHELL = ['./', 'index.html', 'app.js', 'onb.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'bolso-data').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const url = new URL(r.url);
  if (url.origin === location.origin) {
    // rede primeiro (pega atualizações), cache se offline
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
  } else if (/fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })));
  }
});
async function remind() {
  const c = await caches.open('bolso-data'); const res = await c.match('summary.json'); if (!res) return;
  const d = await res.json(); if (!d.remind) return;
  const now = new Date(); const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const sent = await c.match('sent.json').then(r => r ? r.json() : {}).catch(() => ({}));
  if (d.msgs && d.msgs.length && sent.alerts !== today) {
    await self.registration.showNotification(`Bolso: ${d.msgs.length} aviso${d.msgs.length > 1 ? 's' : ''}`, { body: d.msgs.slice(0, 3).join('\n'), tag: 'bolso-avisos', icon: 'icons/icon-192.png', badge: 'icons/badge.png', data: { url: './#bills' } });
    sent.alerts = today;
  }
  if (now.getHours() >= d.hour && sent.daily !== today && !(d.day === today && d.hasToday)) {
    await self.registration.showNotification('Anotou os gastos de hoje?', { body: 'Toque e fale: "gastei 30 no almoço". Leva 5 segundos.', tag: 'bolso-diario', icon: 'icons/icon-192.png', badge: 'icons/badge.png', data: { url: './?acao=voz' } });
    sent.daily = today;
  }
  await c.put('sent.json', new Response(JSON.stringify(sent)));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'bolso-lembrete') e.waitUntil(remind()); });
self.addEventListener('push', e => { const d = e.data ? e.data.json() : {}; e.waitUntil(self.registration.showNotification(d.title || 'Bolso', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge.png', data: { url: d.url || './' } })); });
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { for (const w of ws) { if ('focus' in w) { w.navigate(url); return w.focus(); } } return clients.openWindow(url); }));
});
