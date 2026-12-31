import '../ortak/stil.css';
import { App } from '@capacitor/app';
import type { Okuma } from '../motor/turler.ts';
import { gazDurumu, yeniEsikler, type GazDurumu } from '../motor/durum.ts';
import { donemBilgisi, kademele, smEvir, tutar } from '../motor/gaz.ts';
import { elektrikDurumu } from '../motor/elektrik.ts';
import { acikDonem, endeksTarihte, kapaliDonemler, okumaDenetle, sirala, type OkumaSorunu } from '../motor/okuma.ts';
import { AYLAR, ayEkle, bugunMetni, gunFarki, tarihYaz } from '../motor/tarih.ts';
import { endeksAdaylari } from '../motor/sayac-oku.ts';
import { asagi, esc, sade, sayi, sayiOku, simge, yuzde } from '../ortak/bicim.ts';
import { anaSonuc, aylarTablosu, dolulukCubugu, durumSatiri, tahminiNotlari } from '../ortak/gorunum.ts';
import { hesapAnlatimi, NOT } from '../ortak/anlatim.ts';
import { haftalikIcs } from '../ortak/ics.ts';
import { tema, temaDugmesi } from '../ortak/tema.ts';
import { veri, verileriYenile } from '../ortak/veriler.ts';
import { bosYil, dogrula, kaydet, kimlik, yeniEv, yukle, type Durum, type Ev } from './depo.ts';
import { android, bildirimeDokununca, bildirimIzni, cubuklar, dosyaVer, esikBildir, fotografOku, haftalikKur } from './yerel.ts';
import { gunlukGrafik } from './grafik.ts';

let D: Durum = yukle();
const ekranEl = document.querySelector<HTMLElement>('#ekran')!;
const $ = <T extends HTMLElement = HTMLInputElement>(s: string) => ekranEl.querySelector<T>(s)!;
const bugun = () => bugunMetni();
const ev = (): Ev | undefined => D.evler.find(e => e.id === D.secili) ?? D.evler[0];
const ilSecenek = (secili: string) => '<option value="">İl seç</option>' + Object.entries(veri.limitler.iller).map(([k, ad]) => `<option value="${k}"${k === secili ? ' selected' : ''}>${ad}</option>`).join('');
const durumu = (e: Ev): GazDurumu | null => gazDurumu(veri.limitler, veri.kurallar, e, bugun());

let bildiriSaat = 0;
function bildiri(m: string) {
  const b = document.querySelector<HTMLElement>('#bildiri')!;
  b.textContent = m; b.hidden = false; clearTimeout(bildiriSaat);
  bildiriSaat = window.setTimeout(() => { b.hidden = true; }, 4000);
}
function sakla(m?: string) {
  if (!kaydet(D)) bildiri('Kaydedilemedi: cihazın depolama alanı kapalı ya da dolu.');
  else if (m) bildiri(m);
}

/** Tahmin eşiği geçtiyse dönemde bir kez bildirir. */
function esikleriDenetle(e: Ev) {
  if (e.muaf) return;
  const d = durumu(e);
  if (!d || d.donemBitti) return;
  if (e.bildirilen.donem !== d.donem.bas) e.bildirilen = { donem: d.donem.bas, esikler: [] };
  const yeni = yeniEsikler(Math.max(d.tahminOrani ?? 0, d.oran), e.bildirilen.esikler);
  if (!yeni.length) return;
  e.bildirilen.esikler.push(...yeni);
  void esikBildir(e.ad, Math.max(...yeni), D.evler.indexOf(e));
}

const sayiAlani = (id: string, etiket: string, deger: string, ek = '', ipucu = '') =>
  `<label class="alan">${etiket}<input class="rakam" id="${id}" inputmode="decimal" autocomplete="off" value="${esc(deger)}" ${ek}>${ipucu ? `<small>${ipucu}</small>` : ''}</label>`;
const hataKutusu = '<p class="uyari s-asiyor" id="hata" role="alert" hidden></p>';
function hata(m: string, odak?: string) { const h = $('#hata'); h.innerHTML = m; h.hidden = false; h.scrollIntoView({ block: 'center' }); if (odak) $(odak).focus({ preventScroll: true }); }

const sistemAlani = (e: Ev) => `<div class="alan"><span id="sis">Isınma sistemi</span><div class="secim" role="radiogroup" aria-labelledby="sis">
  <label><input type="radio" name="merkezi" value="0"${e.merkezi ? '' : ' checked'}>Bireysel</label><label><input type="radio" name="merkezi" value="1"${e.merkezi ? ' checked' : ''}>Merkezi</label></div></div>
  <div id="haneKap"${e.merkezi ? '' : ' hidden'}>${sayiAlani('hane', 'Binadaki hane sayısı', e.merkezi ? String(e.hane) : '', '', 'Bina sayacının tüketimi bu sayıya bölünür.')}</div>`;
const sistemBagla = () => ekranEl.querySelectorAll<HTMLInputElement>('[name=merkezi]').forEach(r => r.addEventListener('change', () => { $('#haneKap').hidden = !merkeziMi(); }));
const merkeziMi = () => $('[name=merkezi]:checked').value === '1';
function haneOku(): number | null { if (!merkeziMi()) return 1; const h = sayiOku($('#hane').value); return h && Number.isInteger(h) ? h : null; }

// ---------- Kurulum ----------
function kurulum(ekstra = false) {
  const h = sessionStorage.getItem('fatura-siniri/tasi');
  const t: { il?: string; tarih?: string; endeks?: string; sonraki?: string } = h ? JSON.parse(h) : {};
  const e = yeniEv({ il: t.il ?? '' });
  ekranEl.innerHTML = `
  <h1>${ekstra ? 'Yeni ev ekle' : 'Sınırı aşmadan önce gör'}</h1>
  <p class="soluk">${ekstra ? 'Bu evin son faturasını eline al.' : 'Son doğalgaz faturanı eline al. Dört bilgi yeter; hepsi yalnız bu cihazda kalır.'}</p>
  <form class="yigin genis" id="f" novalidate>
    ${ekstra ? `<label class="alan">Evin adı<input id="ad" maxlength="40" value="" placeholder="Annemin evi"></label>` : ''}
    <label class="alan">İl<select id="il">${ilSecenek(e.il)}</select></label>
    <label class="alan">Son faturadaki okuma tarihi<input type="date" id="tarih" max="${bugun()}" value="${esc(t.tarih ?? '')}"><small>Faturada “son okuma tarihi” yazar.</small></label>
    ${sayiAlani('endeks', 'Son faturadaki endeks (m³)', t.endeks ?? '', 'placeholder="12345"', 'Faturada “son endeks” yazar.')}
    <label class="alan">Tahmini sonraki okuma tarihi<input type="date" id="sonraki" value="${esc(t.sonraki ?? '')}"><small>Boş bırakırsan bir ay sonrası alınır.</small></label>
    ${sistemAlani(e)}
    ${sayiAlani('katsayi', 'Düzeltme katsayısı (isteğe bağlı)', '', 'placeholder="1,02345"', 'Faturada yazar. Boşsa 1 alınır ve sonuç tahminî sayılır.')}
    ${hataKutusu}<button class="dugme tam">Kaydet ve hesapla</button>
    ${ekstra ? '<a class="dugme ikinci tam" href="#ayar">Vazgeç</a>' : '<label class="dugme ikinci tam">Yedekten geri yükle<input type="file" id="yedek" accept=".json,application/json" hidden></label>'}
  </form><p class="kucuk soluk">${NOT}</p>`;
  sistemBagla();
  $('#tarih').addEventListener('change', () => { if ($('#tarih').value && !$('#sonraki').value) $('#sonraki').value = ayEkle($('#tarih').value); });
  if (!ekstra) yedekBagla();
  $<HTMLFormElement>('#f').addEventListener('submit', o => {
    o.preventDefault();
    const tarih = $('#tarih').value, endeks = sayiOku($('#endeks').value), hane = haneOku(), kat = $('#katsayi').value.trim(), katsayi = kat ? sayiOku(kat, 'ondalik') : null;
    if (!$('#il').value) return hata('İlini seç.', '#il');
    if (!tarih || tarih > bugun()) return hata('Son faturadaki okuma tarihini gir. İleri bir tarih olamaz.', '#tarih');
    if (tarih < '2026-04-04') return hata('Kademeli tarife 4 Nisan 2026’da başladı. Daha yeni bir fatura gir.', '#tarih');
    if (endeks === null) return hata('Endeksi yalnız rakamla gir. Örnek: 12345', '#endeks');
    const sonraki = $('#sonraki').value || ayEkle(tarih);
    if (sonraki <= tarih || gunFarki(tarih, sonraki) > 100) return hata('Sonraki okuma tarihi, son okumadan sonra ve en çok 100 gün içinde olmalı.', '#sonraki');
    if (!hane) return hata('Hane sayısını tam sayı olarak gir.', '#hane');
    if (kat && (!katsayi || katsayi > 5 || katsayi < 0.5)) return hata('Düzeltme katsayısı genelde 1’e yakındır. Örnek: 1,02345', '#katsayi');
    Object.assign(e, { ad: ekstra ? $('#ad').value.trim() || `Ev ${D.evler.length + 1}` : 'Evim', il: $('#il').value, merkezi: merkeziMi(), hane, katsayi, sonraki, okumalar: [{ id: kimlik(), tarih, endeks, fatura: true }] });
    D.evler.push(e); D.secili = e.id; sessionStorage.removeItem('fatura-siniri/tasi');
    sakla('Kaydedildi'); git('gaz');
    void bildirimIzni().catch(() => false); // sınır uyarısı için; istenmezse uygulama aynen çalışır
  });
}

// ---------- Doğalgaz (ana ekran) ----------
function gaz(e: Ev) {
  if (e.muaf) {
    ekranEl.innerHTML = `<h1>Doğalgaz</h1><div class="uyari s-iyi">${durumSatiri('iyi', 'Bu eve kademe uygulanmaz')}<p>Ayarlarda muaf olarak işaretledin. Bütün tüketim Kademe 1 sayılır.</p></div>`;
    return;
  }
  const d = durumu(e);
  if (!d) { git('okuma'); return; }
  const c = e.hane / (e.katsayi || 1);
  let para = '';
  if (d.tahminAylar && e.fiyat1 && e.fiyat2) {
    const t = tutar(d.tahminAylar, e.fiyat1, e.fiyat2, e.hane);
    para = `<p>Dönem sonu tahminî tutar <strong class="rakam">${sayi(t.toplam, 0)} TL</strong>.${t.fark > 0.5 ? ` Sınır aşılmasaydı <strong class="rakam">${sayi(t.fark, 0)} TL</strong> daha az olurdu.` : ''}</p>`;
  }
  ekranEl.innerHTML = `
  <h1 style="font-size:1.45rem">Bugünden sonra günde en fazla kaç m³ yakabilirim?</h1>
  <section class="yigin">${anaSonuc(d, e.katsayi, e.hane)}${d.donemBitti ? '' : dolulukCubugu(d, e.katsayi, e.hane)}</section>
  <a class="dugme tam" href="#okuma${d.donemBitti ? '/fatura' : ''}">${d.donemBitti ? 'Yeni fatura okumasını gir' : 'Bugünkü endeksi gir'}</a>
  ${d.bilgi.engel ? '' : `<section class="kart yigin"><h2>Dönem sonu tahmini</h2>
    ${d.tahmin !== null ? `<p><strong class="rakam" style="font-size:1.6rem">${sayi(d.tahmin * c, 1)} m³</strong> <span class="soluk">tahmin, sınırın ${yuzde(d.tahminOrani!)} kadarı</span></p>` : '<p class="soluk">Tahmin için en az bir okuma daha gir.</p>'}
    ${aylarTablosu(d, e.katsayi, e.hane)}${para}
    <p class="kucuk soluk">Dönem: ${tarihYaz(d.donem.bas)} - ${tarihYaz(d.donem.bit)} (${d.bilgi.gun} gün)${d.donemBitti ? '' : `, ${gunFarki(bugun(), d.donem.bit)} gün kaldı`}. Bu dönemde sayaçtan geçen: ${sade(d.m3)} m³.</p></section>`}
  ${tahminiNotlari(d, e.katsayi)}
  <p class="kucuk soluk">${NOT} <a href="#hesap">Hesap nasıl yapılıyor?</a></p>`;
}

// ---------- Okuma ekle ----------
const SORUN: Record<OkumaSorunu, string> = {
  gelecek: 'İleri bir tarih için okuma girilemez.', 'ayni-gun': 'Bu tarihte zaten bir okuma var.',
  kucuk: 'Bu endeks önceki okumadan küçük. Sayaç geri gitmez; rakamları bir daha kontrol et.', buyuk: 'Bu endeks daha sonraki bir okumadan büyük. Tarihi ve rakamları kontrol et.',
  sicrama: 'Bu endekse göre günlük tüketim çok yüksek çıkıyor. Kırmızı (virgülden sonraki) haneleri de yazmış olabilirsin.',
};
function okuma(e: Ev, alt = '') {
  const son = sirala(e.okumalar).at(-1), elektrikte = alt === 'elektrik', liste = () => (elektrikte ? e.elektrik.okumalar : e.okumalar), birim = elektrikte ? 'kWh' : 'm³';
  const sonuncu = elektrikte ? sirala(e.elektrik.okumalar).at(-1) : son;
  ekranEl.innerHTML = `<h1>${elektrikte ? 'Elektrik' : 'Doğalgaz'} okuması ekle</h1>
  ${sonuncu ? `<p class="soluk">Son okuma: <strong class="rakam">${sade(sonuncu.endeks)}</strong> ${birim}, ${tarihYaz(sonuncu.tarih)}</p>` : ''}
  ${android && !elektrikte ? `<div class="iki"><label class="dugme ikinci">${simge.kamera.replace('<svg', '<svg width="26"')} Fotoğraf çek<input type="file" id="cek" accept="image/*" capture="environment" hidden></label><label class="dugme ikinci">Galeriden seç<input type="file" id="sec" accept="image/*" hidden></label></div><div id="foto" class="yigin" hidden></div>` : ''}
  <form id="f" class="yigin genis" novalidate>
    <label class="alan">Sayaçtaki endeks (${birim})<input class="rakam" id="endeks" inputmode="decimal" autocomplete="off" style="font-size:1.9rem;letter-spacing:.08em" placeholder="${sonuncu ? Math.floor(sonuncu.endeks) : '12345'}"><small>${elektrikte ? 'Toplam (T) endeksini yaz.' : 'Siyah haneleri yaz. Kırmızı haneleri istersen virgülden sonra ekle.'}</small></label>
    <label class="alan">Okuma tarihi<input type="date" id="tarih" value="${bugun()}" max="${bugun()}"></label>
    ${elektrikte ? '' : `<label class="isaret"><input type="checkbox" id="fatura"${alt === 'fatura' ? ' checked' : ''}><span>Bu, faturada yazan okuma. Yeni dönem bununla başlasın.</span></label>
    <label class="alan" id="sonKap"${alt === 'fatura' ? '' : ' hidden'}>Tahmini sonraki okuma tarihi<input type="date" id="sonraki" value="${ayEkle(bugun())}"></label>`}
    ${hataKutusu}<div id="secenek" class="yigin"></div><button class="dugme tam">Kaydet</button></form>`;
  if (!elektrikte) {
    const g = () => { $('#sonKap').hidden = !$('#fatura').checked; if ($('#tarih').value) $('#sonraki').value = ayEkle($('#tarih').value); };
    $('#fatura').addEventListener('change', g); $('#tarih').addEventListener('change', g);
    for (const s of ['#cek', '#sec']) ekranEl.querySelector<HTMLInputElement>(s)?.addEventListener('change', function () { if (this.files?.[0]) void fotograf(this.files[0], e); this.value = ''; });
  }
  const yaz = (o: Okuma, eski?: string) => {
    const l = liste().filter(x => x.id !== eski); l.push(o);
    if (elektrikte) e.elektrik.okumalar = l; else { e.okumalar = l; if (o.fatura) e.sonraki = $('#sonraki').value > o.tarih ? $('#sonraki').value : ayEkle(o.tarih); esikleriDenetle(e); }
    sakla('Okuma kaydedildi'); git(elektrikte ? 'elektrik' : 'gaz');
  };
  $<HTMLFormElement>('#f').addEventListener('submit', olay => {
    olay.preventDefault(); $('#secenek').innerHTML = '';
    const tarih = $('#tarih').value, endeks = sayiOku($('#endeks').value);
    if (endeks === null) return hata('Endeksi yalnız rakamla gir. Örnek: 12345 ya da 12345,678', '#endeks');
    if (!tarih) return hata('Okuma tarihini seç.', '#tarih');
    const yeni: Okuma = { id: kimlik(), tarih, endeks, ...(!elektrikte && $('#fatura').checked ? { fatura: true } : {}) };
    const ayni = liste().find(o => o.tarih === tarih);
    const s = okumaDenetle(liste(), tarih, endeks, bugun(), elektrikte ? 300 : 60 * e.hane);
    if (!s) return yaz(yeni);
    // Aynı günün yerine geçecek değer de komşularına göre denetlenir.
    const s2 = s === 'ayni-gun' ? okumaDenetle(liste().filter(o => o !== ayni), tarih, endeks, bugun(), elektrikte ? 300 : 60 * e.hane) : null;
    hata(SORUN[s2 ?? s]);
    const dugme = (yazi: string, f: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'dugme ikinci tam'; b.textContent = yazi; b.onclick = f; $('#secenek').append(b); };
    if (s === 'ayni-gun' && !s2) dugme(`Eskisinin (${sade(ayni!.endeks)}) yerine bunu yaz`, () => yaz({ ...yeni, ...(ayni!.fatura ? { fatura: true } : {}) }, ayni!.id));
    if ((s2 ?? s) === 'sicrama') dugme('Doğru, yine de kaydet', () => yaz(yeni, ayni?.id));
    if ((s2 ?? s) === 'kucuk' && !elektrikte && tarih >= (sonuncu?.tarih ?? '')) dugme('Sayacım değişti, bununla yeni dönem başlat', () => { $('#fatura').checked = true; yaz({ ...yeni, fatura: true }, ayni?.id); });
  });
}
async function fotograf(dosya: Blob, e: Ev) {
  const k = $('#foto'); k.hidden = false; k.innerHTML = '<p class="soluk" role="status">Fotoğraf okunuyor</p>';
  try {
    const { satirlar, onizleme } = await fotografOku(dosya), son = sirala(e.okumalar).at(-1);
    const adaylar = endeksAdaylari(satirlar, son?.endeks ?? null, son ? gunFarki(son.tarih, bugun()) : 31, 60 * e.hane);
    k.innerHTML = `<img class="onizleme" src="${onizleme}" alt="Çektiğin sayaç fotoğrafı">` + (adaylar.length
      ? `<p><strong>Sayaçtaki rakam bu mu?</strong> Fotoğrafla karşılaştır, gerekirse düzelt. Sen Kaydet’e basmadan kaydedilmez.</p><div class="adaylar">${adaylar.map(a => `<button type="button" class="dugme ikinci" data-a="${a.endeks}">${a.endeks}</button>`).join('')}</div>`
      : '<p>Rakam okunamadı. Sayaca yaklaş, parlamayı önle ya da endeksi elle yaz.</p>');
    // Önceki okumayla uyuşmayan aday (seri numarası olabilir) kutuya kendiliğinden yazılmaz, yalnız düğme olarak durur.
    if (adaylar[0] && (!son || adaylar[0].puan > 2)) $('#endeks').value = String(adaylar[0].endeks);
    k.querySelectorAll<HTMLElement>('[data-a]').forEach(b => b.addEventListener('click', () => { $('#endeks').value = b.dataset.a!; $('#endeks').focus(); }));
  } catch { k.innerHTML = '<p>Fotoğraf okunamadı. Endeksi elle yazabilirsin.</p>'; }
}

// ---------- Geçmiş ----------
function gecmis(e: Ev) {
  const o = sirala(e.okumalar), kapali = kapaliDonemler(e.okumalar).reverse(), c = e.hane / (e.katsayi || 1);
  const sonuc = (d: { bas: string; bit: string; m3: number }) => {
    if (e.muaf) return '<span class="rozet k1">Muaf</span>';
    const b = donemBilgisi(veri.limitler, veri.kurallar, e.il, d);
    return b.engel ? '<span class="soluk">Hesaplanamadı</span>' : kademele(b, smEvir(d.m3, e.katsayi || 1, e.hane)).map(a => `<span class="rozet k${a.kademe}">${a.ad}: Kademe ${a.kademe}</span>`).join(' ');
  };
  ekranEl.innerHTML = `<h1>Geçmiş</h1><section class="kart yigin"><h2>Günlük tüketim</h2>${gunlukGrafik(veri.limitler, e.il, o, c, !e.muaf, Math.max(260, ekranEl.clientWidth - 45))}</section>
  ${kapali.length ? `<section><h2>Biten dönemler</h2><ul class="liste">${kapali.map(d => `<li><span>${tarihYaz(d.bas)} - ${tarihYaz(d.bit)}<br><strong class="rakam">${sade(d.m3)} m³</strong></span><span style="display:grid;gap:.3rem;justify-items:end">${sonuc(d)}</span></li>`).join('')}</ul></section>` : ''}
  <section><h2>Okumalar</h2><ul class="liste">${[...o].reverse().map(r => `<li><span><strong class="rakam">${sade(r.endeks)} m³</strong><br><span class="soluk">${tarihYaz(r.tarih)}${r.fatura ? ', fatura okuması' : ''}</span></span><button class="sil" data-sil="${r.id}" aria-label="${tarihYaz(r.tarih)} okumasını sil">Sil</button></li>`).join('')}</ul></section>`;
  silBagla(e.okumalar, l => { e.okumalar = l; }, r => !!r.fatura && e.okumalar.filter(x => x.fatura).length === 1);
}
function silBagla(liste: Okuma[], yaz: (l: Okuma[]) => void, kilitli: (r: Okuma) => boolean = () => false) {
  ekranEl.querySelectorAll<HTMLElement>('[data-sil]').forEach(b => b.addEventListener('click', () => {
    const r = liste.find(x => x.id === b.dataset.sil)!;
    if (kilitli(r)) return bildiri('Dönem bu okumayla başlıyor. Önce yeni bir fatura okuması ekle.');
    if (b.dataset.emin !== '1') { b.dataset.emin = '1'; b.textContent = 'Emin misin? Sil'; return; }
    yaz(liste.filter(x => x !== r)); sakla('Okuma silindi'); ciz();
  }));
}

// ---------- Elektrik ----------
function elektrik(e: Ev) {
  const yil = Math.max(2027, +bugun().slice(0, 4)), el = e.elektrik, y = el.yillar[yil] ?? bosYil(), yb = `${yil}-01-01`;
  const buYil = sirala(el.okumalar).filter(o => o.tarih >= yb && o.tarih < `${yil + 1}-01-01`), basi = endeksTarihte(el.okumalar, yb);
  const kadar = y.ilkOkumayaKadar ?? (basi && buYil[0] ? Math.max(0, buYil[0].endeks - basi.endeks) : 0);
  const d = elektrikDurumu(veri.kurallar, { yil, okumalar: el.okumalar, ilkOkumayaKadar: kadar, onceki: y.onceki, muaf: el.muaf });
  if (!d) { ekranEl.innerHTML = `<h1>Elektrik</h1><p>${yil} yılının sınırı elimizde yok (veri yok).</p>`; return; }
  const eksik = !!buYil[0] && buYil[0].tarih > yb && y.ilkOkumayaKadar === null && !basi;
  const oran = d.tuketim / d.limit, tahmin = (d.yilSonu ?? 0) / d.limit, tepe = Math.max(1, oran, tahmin) * 1.02, w = (x: number) => (Math.min(1, x / tepe) * 100).toFixed(1) + '%';
  const yazi = { iyi: 'Yıllık sınırın altındasın', dikkat: 'Yıllık sınıra yaklaşıyorsun', asiyor: d.ulasmaKesin ? 'Yıllık sınıra ulaştın' : 'Bu hızla yıllık sınır aşılacak' }[d.seviye];
  ekranEl.innerHTML = `<h1>Elektrik</h1><p class="soluk">Konutta sınır aylık değil yıllıktır: ${yil} için <strong class="rakam">${sayi(d.limit, 0)} kWh</strong>.${bugun() < yb ? ` ${yil} yılı ${gunFarki(bugun(), yb)} gün sonra başlıyor.` : ''}</p>
  ${el.muaf ? `<div class="uyari s-iyi">${durumSatiri('iyi', 'Kapsam dışı olarak işaretledin')}<p>Tüketimin ne olursa olsun pahalı tarife uygulanmaz.</p></div>` : ''}
  ${d.sonTarih ? `<section class="kart yigin s-${d.seviye}"><p class="soluk">1 Ocak’tan ${tarihYaz(d.sonTarih)} tarihine kadar</p><p><strong class="rakam" style="font-size:2.4rem;line-height:1.1">${sayi(d.tuketim, 0)}</strong> kWh</p>
    <div class="cubuk s-${d.seviye}"><div class="cubuk-ray" role="img" aria-label="Yıllık sınırın ${yuzde(oran)} kadarı doldu"><div class="cubuk-tahmin" style="width:${w(tahmin)}"></div><div class="cubuk-dolu" style="width:${w(oran)}"></div><div class="cubuk-sinir" style="left:${w(1)}"></div></div><p class="kucuk"><strong>${yuzde(oran)}</strong> doldu</p></div>
    ${durumSatiri(d.seviye, yazi)}
    ${d.yilSonu !== null ? `<p>Yıl sonu tahmini <strong class="rakam">${sayi(d.yilSonu, 0)} kWh</strong> <span class="soluk">(tahmin, 1 Ocak’tan beri günlük ortalamanla)</span>.</p>` : ''}
    ${d.gunlukHak !== null && !el.muaf ? `<p>Yıl sonuna kadar günde en fazla <strong class="rakam">${sayi(asagi(d.gunlukHak), 1)} kWh</strong> kullanırsan sınırın altında kalırsın.</p>` : ''}
    ${d.ulasmaTarihi && !el.muaf ? `<p>Sınıra ${d.ulasmaKesin ? 'ulaşılan gün' : 'ulaşma tahmini'}: <strong>${tarihYaz(d.ulasmaTarihi)}</strong>.</p>` : ''}
    ${eksik ? '<p class="uyari s-dikkat">1 Ocak ile ilk okuman arasındaki tüketim eksik. Aşağıya faturandaki yıl içi toplamı yaz.</p>' : ''}</section>` : '<p>Henüz bu yıla ait okuma yok. İlk endeksini gir.</p>'}
  ${d.pahaliBaslangic ? `<div class="uyari s-asiyor">${durumSatiri('asiyor', `Pahalı tarife ${tarihYaz(d.pahaliBaslangic)} günü başlar`)}<p>${d.onceki.baslangic === d.pahaliBaslangic ? d.onceki.aciklama : y.onceki.pahalida ? 'Bu gruba daha önce girdiğin için bekleme süresi yok.' : `Sınıra ulaşılan ayı izleyen üçüncü takvim ayının ilk günü${d.ulasmaKesin ? '' : ' (tahmin)'}.`}</p></div>` : ''}
  <a class="dugme tam" href="#okuma/elektrik">Elektrik endeksi gir</a>
  <form id="f" class="kart yigin genis" novalidate><h2>${yil - 1} yılının ${yil} tarifene etkisi</h2><p>${d.onceki.aciklama}</p>
    ${sayiAlani('toplam', `${yil - 1} toplam tüketimi (kWh)`, y.onceki.toplam === null ? '' : sade(y.onceki.toplam), '', 'Aralık veya Ocak faturasında yıllık tüketim olarak yazar.')}
    <label class="alan">${sayi(d.limit, 0)} kWh’e hangi ay ulaştı?<select id="ay"><option value="">Bilmiyorum / ulaşmadı</option>${AYLAR.map((a, i) => `<option value="${i + 1}"${y.onceki.ulasmaAyi === i + 1 ? ' selected' : ''}>${a} ${yil - 1}</option>`).join('')}</select></label>
    <label class="isaret"><input type="checkbox" id="pahalida"${y.onceki.pahalida ? ' checked' : ''}><span>${yil - 1} yılında zaten pahalı tarifedeydim</span></label>
    ${sayiAlani('kadar', `1 Ocak ${yil} ile ilk okuman arasındaki tüketim (kWh)`, y.ilkOkumayaKadar === null ? '' : sade(y.ilkOkumayaKadar), '', '1 Ocak’ta okuma girdiysen boş bırak.')}
    <label class="isaret"><input type="checkbox" id="emuaf"${el.muaf ? ' checked' : ''}><span>Kapsam dışıyım (şehit ailesi, gazi, yaşam destek cihazı, ikili anlaşma)</span></label>
    ${hataKutusu}<button class="dugme ikinci tam">Kaydet</button></form>
  ${el.okumalar.length ? `<section><h2>Elektrik okumaları</h2><ul class="liste">${sirala(el.okumalar).reverse().map(r => `<li><span><strong class="rakam">${sade(r.endeks)} kWh</strong><br><span class="soluk">${tarihYaz(r.tarih)}</span></span><button class="sil" data-sil="${r.id}" aria-label="${tarihYaz(r.tarih)} okumasını sil">Sil</button></li>`).join('')}</ul></section>` : ''}
  <p class="kucuk soluk">${NOT} <a href="#hesap">Kural ve kaynaklar</a></p>`;
  silBagla(el.okumalar, l => { el.okumalar = l; });
  $<HTMLFormElement>('#f').addEventListener('submit', o => {
    o.preventDefault();
    const oku = (id: string) => { const v = $(id).value.trim(); return v ? sayiOku(v) ?? NaN : null; }, toplam = oku('#toplam'), k = oku('#kadar');
    if (Number.isNaN(toplam)) return hata('Toplam tüketimi yalnız rakamla gir.', '#toplam');
    if (Number.isNaN(k)) return hata('Tüketimi yalnız rakamla gir.', '#kadar');
    el.yillar[yil] = { ilkOkumayaKadar: k, onceki: { toplam, ulasmaAyi: +$('#ay').value || null, pahalida: $('#pahalida').checked } };
    el.muaf = $('#emuaf').checked; sakla('Kaydedildi'); ciz(); scrollTo(0, 0);
  });
}

// ---------- Ayarlar ----------
const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
function ayar(e: Ev) {
  const h = D.hatirlatma, fiyat = (x: number | null) => (x === null ? '' : sade(x, 6));
  ekranEl.innerHTML = `<h1>Ayarlar</h1>
  <form id="f" class="kart yigin genis" novalidate><h2>${esc(e.ad)}</h2>
    <label class="alan">Evin adı<input id="ad" maxlength="40" value="${esc(e.ad)}"></label>
    <label class="alan">İl<select id="il">${ilSecenek(e.il)}</select></label>
    <label class="alan">Tahmini sonraki okuma tarihi<input type="date" id="sonraki" value="${e.sonraki}"></label>
    ${sistemAlani(e)}
    ${sayiAlani('katsayi', 'Düzeltme katsayısı', fiyat(e.katsayi), 'placeholder="1,02345"', 'Faturada yazar. Boşsa 1 alınır ve sonuç tahminî sayılır.')}
    <div class="iki">${sayiAlani('f1', 'Kademe 1 fiyatı (TL/Sm³)', fiyat(e.fiyat1))}${sayiAlani('f2', 'Kademe 2 fiyatı (TL/Sm³)', fiyat(e.fiyat2))}</div>
    <p class="ipucu">Fiyatları faturandan, vergiler dahil yaz. Boş bırakırsan TL gösterilmez.</p>
    <label class="isaret"><input type="checkbox" id="muaf"${e.muaf ? ' checked' : ''}><span>Bu ev kademeden muaf (şehit ailesi, gazi, ibadethane)</span></label>
    ${hataKutusu}<button class="dugme tam">Kaydet</button></form>
  <section class="kart yigin"><h2>Haftalık hatırlatma</h2><div class="iki"><label class="alan">Gün<select id="gun">${GUNLER.map((g, i) => `<option value="${i + 1}"${h.gun === i + 1 ? ' selected' : ''}>${g}</option>`).join('')}</select></label><label class="alan">Saat<input type="time" id="saat" value="${h.saat}"></label></div>
    ${android ? `<button class="dugme ikinci tam" id="hat">${h.acik ? 'Hatırlatmayı güncelle' : 'Hatırlatmayı aç'}</button>${h.acik ? '<button class="dugme ikinci tam" id="hatKapat">Hatırlatmayı kapat</button>' : ''}<p class="ipucu">Tahmin sınırın %80’ini ve %100’ünü geçince de bildirim gelir.</p>`
      : '<button class="dugme ikinci tam" id="ics">Takvim dosyasını indir (.ics)</button><p class="ipucu">Dosyayı açınca telefonunun takvimine her hafta tekrar eden bir hatırlatma eklenir.</p>'}</section>
  <section class="kart yigin"><h2>Evler</h2><ul class="liste">${D.evler.map(x => `<li><span><strong>${esc(x.ad)}</strong><br><span class="soluk">${veri.limitler.iller[x.il]}</span></span><button class="sil" data-ev="${x.id}" aria-label="${esc(x.ad)} evini sil">Sil</button></li>`).join('')}</ul><a class="dugme ikinci tam" href="#yeni">Ev ekle</a></section>
  <section class="kart yigin"><h2>Yedek</h2><p>Verilerin yalnız bu cihazda. Telefon değiştirmeden önce yedek al.</p><button class="dugme ikinci tam" id="al">Yedek al (JSON)</button><label class="dugme ikinci tam">Yedekten geri yükle<input type="file" id="yedek" accept=".json,application/json" hidden></label></section>
  <section class="yigin"><a class="dugme ikinci tam" href="#hesap">Hesap nasıl yapılıyor?</a><p class="kucuk soluk">Fatura Sınırı ${__SURUM__}. İl limitleri son kontrol: ${tarihYaz(veri.limitler.guncelleme)}. ${NOT}</p></section>`;
  sistemBagla(); yedekBagla();
  $<HTMLFormElement>('#f').addEventListener('submit', o => {
    o.preventDefault();
    const oku = (id: string) => { const v = $(id).value.trim(); return v ? sayiOku(v, 'ondalik') ?? NaN : null; }, katsayi = oku('#katsayi'), f1 = oku('#f1'), f2 = oku('#f2'), hane = haneOku(), son = acikDonem(e.okumalar, e.sonraki)!.bas;
    if (!$('#il').value) return hata('İlini seç.', '#il');
    if (!$('#sonraki').value || $('#sonraki').value <= son || gunFarki(son, $('#sonraki').value) > 100) return hata(`Sonraki okuma ${tarihYaz(son)} tarihinden sonra ve en çok 100 gün içinde olmalı.`, '#sonraki');
    if (!hane) return hata('Hane sayısını tam sayı olarak gir.', '#hane');
    if (katsayi !== null && !(katsayi >= 0.5 && katsayi <= 5)) return hata('Düzeltme katsayısı genelde 1’e yakındır. Örnek: 1,02345', '#katsayi');
    if (Number.isNaN(f1) || Number.isNaN(f2) || (f1 === null) !== (f2 === null)) return hata('İki fiyatı da gir ya da ikisini de boş bırak. Örnek: 12,34', '#f1');
    Object.assign(e, { ad: $('#ad').value.trim() || 'Evim', il: $('#il').value, sonraki: $('#sonraki').value, merkezi: merkeziMi(), hane, katsayi, fiyat1: f1 || null, fiyat2: f2 || null, muaf: $('#muaf').checked });
    esikleriDenetle(e); sakla('Kaydedildi'); git('gaz');
  });
  const hatirlat = async (acik: boolean) => {
    D.hatirlatma = { acik, gun: +$('#gun').value, saat: $('#saat').value || '10:00' };
    const oldu = await haftalikKur(D.hatirlatma).catch(() => false);
    if (!oldu) D.hatirlatma.acik = false;
    sakla(!acik ? 'Hatırlatma kapandı' : oldu ? `Her ${GUNLER[D.hatirlatma.gun - 1]} ${D.hatirlatma.saat} hatırlatılacak` : 'Bildirim izni verilmedi. Telefon ayarlarından açabilirsin.'); ciz();
  };
  ekranEl.querySelector('#hat')?.addEventListener('click', () => void hatirlat(true));
  ekranEl.querySelector('#hatKapat')?.addEventListener('click', () => void hatirlat(false));
  ekranEl.querySelector('#ics')?.addEventListener('click', () => {
    D.hatirlatma = { ...h, gun: +$('#gun').value, saat: $('#saat').value || '10:00' }; sakla('Takvim dosyası indirildi');
    void dosyaVer('sayac-okuma.ics', haftalikIcs(D.hatirlatma.gun, D.hatirlatma.saat), 'text/calendar;charset=utf-8');
  });
  $('#al').addEventListener('click', () => void dosyaVer(`fatura-siniri-yedek-${bugun()}.json`, JSON.stringify(D, null, 1), 'application/json').catch(() => bildiri('Yedek verilemedi.')));
  ekranEl.querySelectorAll<HTMLElement>('[data-ev]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.emin !== '1') { b.dataset.emin = '1'; b.textContent = 'Bütün okumalarıyla sil'; return; }
    D.evler = D.evler.filter(x => x.id !== b.dataset.ev); if (D.secili === b.dataset.ev) D.secili = D.evler[0]?.id ?? '';
    sakla('Ev silindi'); ciz();
  }));
}
function yedekBagla() {
  $('#yedek').addEventListener('change', async function (this: HTMLInputElement) {
    const dosya = this.files?.[0]; this.value = '';
    if (!dosya) return;
    try {
      const y = dogrula(JSON.parse(await dosya.text()), veri.limitler.iller);
      if (!y.evler.length) throw new Error('Yedekte ev bulunamadı.');
      if (D.evler.length && !confirm(`Yedekte ${y.evler.length} ev var. Bu cihazdaki kayıtların yerine geçsin mi?`)) return;
      D = y; sakla('Yedek yüklendi'); void haftalikKur(D.hatirlatma).catch(() => false); git('gaz');
    } catch (x) { bildiri(x instanceof SyntaxError ? 'Dosya okunamadı: geçerli bir JSON yedeği değil.' : (x as Error).message); }
  });
}
const hesap = () => { ekranEl.innerHTML = `<h1>Hesap nasıl yapılıyor?</h1><div class="metin">${hesapAnlatimi(veri.limitler, veri.kurallar)}</div>`; };

// ---------- Yönlendirme ----------
const git = (e: string) => { if (location.hash === '#' + e) ciz(); else location.hash = e; };
function ciz() {
  const [ekran, alt] = (location.hash.slice(1) || 'gaz').split('/'), e = ev(), menu = document.querySelector<HTMLElement>('.alt-menu')!, sec = document.querySelector<HTMLSelectElement>('#evSec')!;
  menu.hidden = !e; sec.hidden = D.evler.length < 2;
  sec.innerHTML = D.evler.map(x => `<option value="${x.id}"${x === e ? ' selected' : ''}>${esc(x.ad)}</option>`).join('');
  menu.querySelectorAll('a').forEach(a => { if (a.hash === '#' + ekran) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (ekran === 'hesap') hesap();
  else if (!e) kurulum();
  else if (ekran === 'yeni') kurulum(true);
  else ({ okuma: () => okuma(e, alt), gecmis: () => gecmis(e), elektrik: () => elektrik(e), ayar: () => ayar(e) }[ekran] ?? (() => gaz(e)))();
}
addEventListener('hashchange', () => { ciz(); scrollTo(0, 0); });
document.querySelector('#evSec')!.addEventListener('change', function (this: HTMLSelectElement) { D.secili = this.value; sakla(); ciz(); });
const cubukUydur = () => cubuklar(tema() === 'acik');
temaDugmesi(document.querySelector('#tema'), cubukUydur);
cubukUydur();
if (android) addEventListener('resize', cubukUydur); // ekran dönünce Capacitor çubuk rengini sıfırlıyor
document.addEventListener('visibilitychange', () => { if (!document.hidden && /^(#gaz)?$/.test(location.hash)) ciz(); });
bildirimeDokununca(git);
if (android) {
  void App.addListener('backButton', () => { if (/^(#gaz)?$/.test(location.hash) || !D.evler.length) void App.exitApp(); else git('gaz'); });
}
ciz();
void verileriYenile().then(y => { if (y) ciz(); });
if (!android && 'serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js');
