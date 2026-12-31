// Derlemede doldurulur: sürüm ve ön yüklenecek dosyalar. Aynı alan adındaki diğer projelerin önbelleğine dokunmaz.
const AD = 'fatura-siniri-b4053d7f14', DOSYALAR = ["","uygulama/","simge.svg","manifest.webmanifest","data/limitler.json","data/kurallar.json","assets/archivo-latin-ext-wght-normal-Bth2Mvsx.woff2","assets/archivo-latin-wght-normal-D7X7RNDt.woff2","assets/index-B-gEb742.js","assets/index-CeZKcCQn.js","assets/jetbrains-mono-latin-ext-wght-normal-_yqCs_Gv.woff2","assets/jetbrains-mono-latin-wght-normal-xHmpkLLx.woff2","assets/manrope-latin-ext-wght-normal-pZew50i2.woff2","assets/manrope-latin-wght-normal-DJf-PKTH.woff2","assets/veriler-BPVJ9aAY.css","assets/veriler-RbqIXSA1.js","assets/web-C4Bst9ZL.js","assets/web-CLUqVRAb.js","assets/web-Dd-0YcWL.js","assets/web-TziUeRBP.js"], KOK = new URL('./', self.location).pathname;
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
