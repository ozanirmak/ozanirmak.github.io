// Vite derlemesinden sonra çalışır: dist/index.html kalıbından ana sayfa, 81 il sayfası ve bilgi sayfalarını gerçek HTML olarak yazar.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import type { Kurallar, LimitVerisi } from '../src/motor/turler.ts';
import { donemBilgisi, kademele } from '../src/motor/gaz.ts';
import { limitBul } from '../src/motor/veri.ts';
import { AYLAR, tarihYaz } from '../src/motor/tarih.ts';
import { asagi, esc, sayi, simge } from '../src/ortak/bicim.ts';
import { hesapAnlatimi, NOT, sss, sssHtml, sssSema, yeniTabloVar } from '../src/ortak/anlatim.ts';

const DIST = 'dist/', KOK = '/fatura-siniri/', SITE = 'https://ozanirmak.github.io' + KOK;
const oku = (d: string) => JSON.parse(readFileSync(d, 'utf8'));
const V: LimitVerisi = oku('data/limitler.json'), K: Kurallar = oku('data/kurallar.json');
const APK: { surum: string; adres: string; mb: number } | null = existsSync('data/apk.json') ? oku('data/apk.json') : null;
const kalip = readFileSync(DIST + 'index.html', 'utf8');
if (!kalip.includes('<!--govde-->') || !kalip.includes('<!--bas-->')) throw new Error('Kalıp yer tutucuları yok');

const ilYolu = (il: string) => `${il}-dogalgaz-kademe-siniri/`;
const iller = Object.entries(V.iller).sort((a, b) => a[1].localeCompare(b[1], 'tr'));
const BU = { yil: 2027, ay: 1 };
const lim = (il: string, ay: number, yil = BU.yil) => limitBul(V, il, yil, ay)!;
const SSS = sss(V), YENI = yeniTabloVar(V);
const yokNotu = ` 2027 tablosu ${tarihYaz(V.guncelleme)} kontrolünde yayımlanmamıştı; yayımlanınca bu değer değişebilir.`;

const ust = `<header class="ust"><div class="kap"><a class="marka" href="${KOK}"><img src="${KOK}simge.svg" alt="" width="36" height="36">Fatura Sınırı</a><nav aria-label="Site"><a href="${KOK}#iller">İller</a><a href="${KOK}hesap-nasil-yapiliyor/">Hesap nasıl yapılıyor</a><a href="${KOK}sik-sorulan-sorular/">Sorular</a><button class="simge-dugme" id="tema" aria-label="Açık ya da koyu tema">${simge.tema}</button><a class="dugme" href="${KOK}uygulama/">Takip</a></nav></div></header>`;
const alt = `<footer class="alt"><div class="kap"><nav aria-label="Alt bağlantılar"><a href="${KOK}">Hesaplayıcı</a><a href="${KOK}uygulama/">Sayaç takibi</a><a href="${KOK}hesap-nasil-yapiliyor/">Hesap nasıl yapılıyor</a><a href="${KOK}sik-sorulan-sorular/">Sık sorulan sorular</a><a href="${KOK}gizlilik/">Gizlilik</a><a href="https://github.com/ozanirmak/ozanirmak.github.io/tree/main/fatura-siniri-kaynak">Kaynak kod</a></nav><p>${NOT} İl limitleri BOTAŞ’ın yayımladığı listelerdendir, son kontrol ${tarihYaz(V.guncelleme)}.</p><p>Tasarım: Ozan Irmak</p></div></footer>`;

const hesaplayici = (il = '') => `<div class="kart yigin genis">
<div id="sonuc" class="yigin" aria-live="polite"><p class="soluk">Hesaplayıcı için JavaScript açık olmalı.</p></div>
<form id="hesapla" class="yigin" novalidate>
<label class="alan">İl<select name="il"><option value="">İl seç</option>${iller.map(([k, ad]) => `<option value="${k}"${k === il ? ' selected' : ''}>${ad}</option>`).join('')}</select></label>
<div class="iki"><label class="alan">Son faturadaki okuma tarihi<input type="date" name="ilk"></label><label class="alan">Son faturadaki endeks<input class="rakam" name="e1" inputmode="decimal" autocomplete="off" placeholder="12345"></label></div>
<div class="iki"><label class="alan">Sayaçta bugün yazan endeks<input class="rakam" name="e2" inputmode="decimal" autocomplete="off" placeholder="12480"></label><label class="alan">Tahmini sonraki okuma<input type="date" name="sonraki"></label></div>
<label class="isaret"><input type="checkbox" name="merkezi"><span>Merkezi sistem (bina sayacı)</span></label>
<label class="alan" hidden>Binadaki hane sayısı<input class="rakam" name="hane" inputmode="numeric" autocomplete="off"></label>
<label class="alan">Düzeltme katsayısı (isteğe bağlı)<input class="rakam" name="katsayi" inputmode="decimal" autocomplete="off" placeholder="1,02345"><small>Faturada yazar. Boşsa 1 alınır.</small></label>
</form><a class="dugme tam" id="takip" href="${KOK}uygulama/">Bu bilgilerle takibe başla</a></div>`;

interface Sayfa { yol: string; baslik: string; aciklama: string; govde: string; sema?: object[] }
const sayfalar: Sayfa[] = [];

const enYuksek = [...iller].sort((a, b) => lim(b[0], 1).deger - lim(a[0], 1).deger);
sayfalar.push({
  yol: '', baslik: 'Fatura Sınırı: doğalgazda günde en fazla kaç m³ yakabilirim?',
  aciklama: '81 ilin BOTAŞ doğalgaz kademe sınırı ve üyeliksiz hesaplayıcı. Sayacını gir, sınırı aşmadan günde en fazla kaç m³ yakabileceğini gör.',
  sema: [{ '@type': 'WebApplication', name: 'Fatura Sınırı', url: SITE, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web, Android', inLanguage: 'tr', offers: { '@type': 'Offer', price: 0, priceCurrency: 'TRY' } }, sssSema(SSS.slice(0, 5))],
  govde: `<main class="site kap"><section class="acilis"><div><h1>Bugünden sonra günde en fazla kaç m³ yakabilirim?</h1><p>Doğalgazda ilin aylık sınırını 1 m³ bile aşarsan o ayın tamamı pahalı Kademe 2 fiyatından faturalanır.</p><p>Son faturanı ve sayacını yaz, aşmadan önce gör. Üyelik yok, bilgilerin cihazından çıkmaz.</p></div>${hesaplayici()}</section>
<section class="izgara2"><div class="yigin"><h2>Telefonuna kur</h2><p>Okumalarını kaydet, dönem sonu tahminini ve elektrikteki yıllık 3.000 kWh sınırını da takip et.</p>${APK ? `<p><a class="dugme" href="${esc(APK.adres)}">Android uygulamasını indir (APK)</a></p><p class="kucuk soluk">Sürüm ${esc(APK.surum)}, ${APK.mb} MB. Haftalık hatırlatma, sınır uyarısı ve fotoğraftan sayaç okuma yalnız Android uygulamasında.</p>` : ''}<p><a class="dugme ikinci" href="${KOK}uygulama/">Tarayıcıda aç</a></p></div><div><h2>Sık sorulanlar</h2>${sssHtml(SSS.slice(0, 5))}<p style="margin-top:1rem"><a href="${KOK}sik-sorulan-sorular/">Bütün sorular</a></p></div></section>
<section id="iller" class="yigin"><h2>İlinin doğalgaz kademe sınırı</h2><p class="soluk">Listede Ocak ayının sınırı yazar (Sm³). 12 ayın tamamı ve günlük sınırlar il sayfasında.</p><label class="alan" style="max-width:24rem">İl ara<input id="ilAra" type="search" placeholder="Eskişehir" autocomplete="off"></label><p id="ilYok" hidden>Bu adla bir il bulunamadı.</p><ul class="iller">${iller.map(([k, ad]) => `<li data-ad="${ad}"><a href="${KOK}${ilYolu(k)}">${ad}<span class="rakam">${sayi(lim(k, 1).deger)}</span></a></li>`).join('')}</ul></section></main>`,
});

for (const [il, ad] of iller) {
  const l = AYLAR.map((_, i) => lim(il, i + 1)), ocak = l[0], aralik = lim(il, 12, 2026), sira = enYuksek.findIndex(x => x[0] === il) + 1;
  const tepe = l.reduce((m, x, i) => (x.deger > l[m].deger ? i : m), 0), dip = l.reduce((m, x, i) => (x.deger < l[m].deger ? i : m), 0);
  const d = { bas: '2026-12-15', bit: '2027-01-15' }, b = donemBilgisi(V, K, il, d), ust1 = asagi(b.sinir, 2), a = kademele(b, b.sinir), dar = b.dilimler.reduce((m, x) => (x.limit!.gunluk < m.limit!.gunluk ? x : m));
  const soru: [string, string][] = [
    [`${ad} için Ocak ayı doğalgaz kademe sınırı kaç?`, `BOTAŞ’ın son listesinde ${ad} Ocak sınırı ${sayi(ocak.deger)} Sm³, günlük karşılığı ${sayi(ocak.gunluk)} Sm³.${ocak.vekil ? yokNotu : ''}`],
    [`${ad} için Aralık 2026 sınırı kaç?`, `${sayi(aralik.deger)} Sm³, günde ${sayi(aralik.gunluk)} Sm³. Bu değer BOTAŞ’ın 30 Ekim 2026’da güncellediği tablodandır.`],
    [`15 Aralık - 15 Ocak arası okunan faturada ${ad} için sınır ne kadar?`, `İki ayın da Kademe 1 kalması için dönemin toplamı en çok ${sayi(ust1)} Sm³ olmalı. Belirleyici ay ${dar.ad}: günlük sınırı daha düşük (${sayi(dar.limit!.gunluk)} Sm³).`],
    [`${ad} sınırını aşınca yalnız fazlası mı pahalı olur?`, 'Hayır. Ay sınırı aşılınca o ayın tüketiminin tamamı Kademe 2 fiyatından faturalanır.'],
  ];
  sayfalar.push({
    yol: ilYolu(il), baslik: `${ad} doğalgaz kademe sınırı: aylık ve günlük limitler`,
    aciklama: `${ad} doğalgaz kademe sınırı: Aralık 2026 ${sayi(aralik.deger)} Sm³, Ocak ${sayi(l[0].deger)} Sm³. 12 ayın listesi, günlük sınırlar ve ücretsiz hesaplayıcı.`,
    sema: [sssSema(soru), { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Fatura Sınırı', item: SITE }, { '@type': 'ListItem', position: 2, name: `${ad} doğalgaz kademe sınırı`, item: SITE + ilYolu(il) }] }],
    govde: `<main class="site kap"><section class="acilis"><div><p class="kucuk"><a href="${KOK}#iller">Bütün iller</a></p><h1>${ad} doğalgaz kademe sınırı</h1><p>Aralık 2026 sınırı <strong class="rakam">${sayi(aralik.deger)}</strong> Sm³, Ocak sınırı <strong class="rakam">${sayi(l[0].deger)}</strong> Sm³. Aşılan ayın tamamı Kademe 2 fiyatından faturalanır.</p>
<div class="tablo-kap"><table><caption class="gizli-yazi">${ad} aylık ve günlük doğalgaz sınırları</caption><thead><tr><th>Ay</th><th class="s">Aylık (Sm³)</th><th class="s">Günlük (Sm³)</th></tr></thead><tbody>${l.map((x, i) => `<tr${i + 1 === BU.ay ? ' class="simdi"' : ''}><td>${AYLAR[i]}</td><td class="s">${sayi(x.deger)}</td><td class="s">${sayi(x.gunluk)}</td></tr>`).join('')}</tbody></table></div>
<p class="kucuk soluk" style="max-width:none;font-size:.9rem">Kaynak: ${[...new Set(l.map(x => x.kaynak))].map(k => `<a href="${V.kaynaklar[k].adres}" target="_blank" rel="noopener">${esc(V.kaynaklar[k].ad)}</a>, ${tarihYaz(V.kaynaklar[k].yayim)}`).join('; ')}.${YENI ? '' : ` 2027 tablosu ${tarihYaz(V.guncelleme)} kontrolünde yoktu.`}</p></div>${hesaplayici(il)}</section>
<section class="metin"><h2>${ad} için ne anlama geliyor?</h2><p>Ocak sınırı yüksekten düşüğe sıralandığında ${ad} 81 il içinde ${sira}. sırada. En geniş ay ${AYLAR[tepe]} (${sayi(l[tepe].deger)} Sm³), en dar ay ${AYLAR[dip]} (${sayi(l[dip].deger)} Sm³).</p><p>Faturan 15 Aralık - 15 Ocak arasını kapsıyorsa ${a.map(x => `${x.ad} için ${x.gun} güne ${sayi(x.ayLimiti)} Sm³`).join(', ')} düşer. Tüketim günlere eşit dağıtıldığından iki ayın da ucuz kalması için toplam ${sayi(ust1)} Sm³’ü geçmemelisin.</p></section>
<section style="max-width:68ch"><h2>${ad} hakkında sorular</h2>${sssHtml(soru)}<p style="margin-top:1rem"><a href="${KOK}hesap-nasil-yapiliyor/">Hesap nasıl yapılıyor?</a></p></section></main>`,
  });
}

sayfalar.push({
  yol: 'hesap-nasil-yapiliyor/', baslik: 'Doğalgaz kademe hesabı nasıl yapılıyor? Kural ve kaynaklar', aciklama: 'BOTAŞ kademeli fiyat kuralı adım adım: günlük limit, iki aya yayılan fatura, merkezi sistem, muafiyetler ve elektrikte 3.000 kWh sınırı.',
  govde: `<main class="site kap"><article class="metin"><h1>Hesap nasıl yapılıyor?</h1>${hesapAnlatimi(V, K)}<p>Limit verisi: <a href="${KOK}data/limitler.json">limitler.json</a>, kurallar: <a href="${KOK}data/kurallar.json">kurallar.json</a>.</p></article></main>`,
});
sayfalar.push({
  yol: 'sik-sorulan-sorular/', baslik: 'Doğalgaz ve elektrik tüketim sınırı: sık sorulan sorular', aciklama: 'Doğalgaz kademe sınırı, iki aya yayılan fatura, merkezi sistem, 2027 tablosu ve elektrikte 3.000 kWh sınırı hakkında kısa cevaplar.',
  sema: [sssSema(SSS)], govde: `<main class="site kap"><article style="max-width:68ch"><h1 style="margin-bottom:1rem">Sık sorulan sorular</h1>${sssHtml(SSS)}</article></main>`,
});
sayfalar.push({
  yol: 'gizlilik/', baslik: 'Gizlilik: Fatura Sınırı', aciklama: 'Fatura Sınırı hesap istemez, sayaç verini cihazında tutar.',
  govde: `<main class="site kap"><article class="metin"><h1>Gizlilik</h1><p>Üyelik, reklam ve izleme yok. Girdiğin il, okuma, fiyat ve elektrik bilgileri yalnız kendi cihazında durur.</p><ul><li><strong>Site:</strong> kayıtlar tarayıcının yerel depolamasındadır. Tarayıcı verisini silersen kayıtlar da silinir; Ayarlar’dan JSON yedeği alabilirsin.</li><li><strong>Android uygulaması:</strong> açılışta kademe sınırlarını güncellemek için bu siteden iki açık dosya indirir. Bu istekte senin bilgilerin yer almaz. Kayıtlar Google yedeğine eklenmez.</li><li><strong>Fotoğraftan okuma:</strong> fotoğraf telefonun içinde Google ML Kit ile okunur, saklanmaz ve gönderilmez. ML Kit, Google’a cihaz modeli ve hata sayısı gibi kullanım ölçümleri gönderebilir; fotoğraf ve sonuç bunun içinde değildir.</li><li><strong>Barındırma:</strong> site GitHub Pages üzerindedir. GitHub ziyaretçi IP adreslerini güvenlik için kaydedebilir.</li></ul></article></main>`,
});

for (const s of sayfalar) {
  const adres = SITE + s.yol, sema = s.sema ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': s.sema }).replace(/</g, '\\u003c')}</script>` : '';
  const bas = `<title>${esc(s.baslik)}</title>\n<meta name="description" content="${esc(s.aciklama)}">\n<link rel="canonical" href="${adres}">\n<meta property="og:title" content="${esc(s.baslik)}"><meta property="og:description" content="${esc(s.aciklama)}"><meta property="og:url" content="${adres}"><meta property="og:type" content="website"><meta property="og:locale" content="tr_TR"><meta property="og:image" content="${SITE}simge-512.png">\n${sema}`;
  mkdirSync(DIST + s.yol, { recursive: true });
  writeFileSync(DIST + s.yol + 'index.html', kalip.replace('<!--bas-->', () => bas).replace('<!--govde-->', () => ust + s.govde + alt));
}
writeFileSync(DIST + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sayfalar.map(s => s.yol).map(y => `<url><loc>${SITE}${y}</loc><lastmod>${V.guncelleme}</lastmod></url>`).join('\n')}\n</urlset>\n`);

const varlik = readdirSync(DIST + 'assets').map(f => 'assets/' + f), sayfaOn = ['', 'uygulama/', 'simge.svg', 'manifest.webmanifest', 'data/limitler.json', 'data/kurallar.json'];
const ozet = createHash('sha256');
for (const f of [...varlik, ...sayfalar.map(s => s.yol + 'index.html'), 'uygulama/index.html']) ozet.update(readFileSync(DIST + f));
writeFileSync(DIST + 'sw.js', readFileSync(DIST + 'sw.js', 'utf8').replace('/*SURUM*/', ozet.digest('hex').slice(0, 10)).replace('/*DOSYALAR*/', () => [...sayfaOn, ...varlik].map(x => JSON.stringify(x)).join(',')));
console.log(`${sayfalar.length} sayfa, ${varlik.length} varlık`);
