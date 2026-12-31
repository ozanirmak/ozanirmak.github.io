// Derlemede doldurulur: sürüm ve ön yüklenecek dosyalar. Aynı alan adındaki diğer projelerin önbelleğine dokunmaz.
const AD = 'fatura-siniri-/*SURUM*/', DOSYALAR = [/*DOSYALAR*/], KOK = new URL('./', self.location).pathname;
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(DOSYALAR.map(d => KOK + d))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('fatura-siniri-') && x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(KOK) || u.pathname.includes('/indir/')) return;
  const sakla = r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(AD).then(c => c.put(e.request, k))); } return r; };
  e.respondWith(u.pathname.includes('/assets/')
    ? caches.match(e.request).then(r => r || fetch(e.request).then(sakla))
    : fetch(e.request).then(sakla).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match(KOK + 'uygulama/') : Response.error()))));
});
