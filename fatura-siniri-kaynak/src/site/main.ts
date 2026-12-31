import '../ortak/stil.css';
import { gazDurumu } from '../motor/durum.ts';
import type { Okuma } from '../motor/turler.ts';
import { ayEkle, bugunMetni, gunFarki } from '../motor/tarih.ts';
import { sayi, sayiOku, tambur } from '../ortak/bicim.ts';
import { anaSonuc, aylarTablosu, dolulukCubugu, tahminiNotlari } from '../ortak/gorunum.ts';
import { temaDugmesi } from '../ortak/tema.ts';
import { veri } from '../ortak/veriler.ts';

temaDugmesi(document.querySelector('#tema'));
if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js');

const f = document.querySelector<HTMLFormElement>('#hesapla');
if (f) {
  const al = (n: string) => f.elements.namedItem(n) as HTMLInputElement, sonuc = document.querySelector<HTMLElement>('#sonuc')!, bugun = bugunMetni();
  al('ilk').max = bugun;
  let sonrakiElle = false;
  const hesapla = () => {
    const ilk = al('ilk').value, e1 = sayiOku(al('e1').value), e2 = sayiOku(al('e2').value), il = al('il').value, merkezi = al('merkezi').checked, hane = merkezi ? sayiOku(al('hane').value) : 1;
    al('hane').closest('label')!.hidden = !merkezi;
    if (ilk && !sonrakiElle) al('sonraki').value = ayEkle(ilk);
    const sonraki = al('sonraki').value, bekle = (m: string) => { sonuc.innerHTML = `<div class="tambur-sar" style="opacity:.55">${tambur('–,–')}<span class="tambur-birim">m³<br>günde en fazla</span></div><p class="soluk">${m}</p>`; };
    if (!il) return bekle('İlini seç, faturandaki okumayı ve bugünkü endeksi yaz.');
    if (!ilk || e1 === null || e2 === null) return bekle('Son faturadaki okuma tarihini, endeksi ve sayacında bugün yazan endeksi gir.');
    if (ilk < '2026-04-04') return bekle('Kademeli tarife 4 Nisan 2026’da başladı. Daha yeni bir fatura gir.');
    if (ilk >= bugun) return bekle('Son faturadaki okuma tarihi bugünden önce olmalı.');
    if (e2 < e1) return bekle('Bugünkü endeks faturadakinden küçük olamaz. Rakamları kontrol et.');
    if (!hane || !Number.isInteger(hane)) return bekle('Binadaki hane sayısını yaz.');
    if (sonraki <= ilk || gunFarki(ilk, sonraki) > 100) return bekle('Sonraki okuma, faturadaki okumadan sonra ve en çok 100 gün içinde olmalı.');
    const k = al('katsayi').value.trim(), katsayi = k ? sayiOku(k, 'ondalik') : null;
    const okumalar: Okuma[] = [{ id: 'a', tarih: ilk, endeks: e1, fatura: true }, { id: 'b', tarih: bugun, endeks: e2 }];
    const d = gazDurumu(veri.limitler, veri.kurallar, { il, okumalar, sonraki, katsayi, hane }, bugun)!;
    sonuc.innerHTML = anaSonuc(d, katsayi, hane) + (d.donemBitti ? '' : dolulukCubugu(d, katsayi, hane)) + aylarTablosu(d, katsayi, hane) + tahminiNotlari(d, katsayi) +
      `<p class="kucuk soluk">Bu dönemde ${sayi(e2 - e1, 1)} m³ yaktın. Tahmin, bugüne kadarki günlük ortalamayla yapılır.</p>`;
  };
  al('sonraki').addEventListener('input', () => { sonrakiElle = true; });
  f.addEventListener('input', hesapla); f.addEventListener('change', hesapla); f.addEventListener('submit', e => e.preventDefault());
  hesapla();
  document.querySelector('#takip')?.addEventListener('click', () => {
    try { sessionStorage.setItem('fatura-siniri/tasi', JSON.stringify({ il: al('il').value, tarih: al('ilk').value, endeks: al('e1').value, sonraki: al('sonraki').value })); } catch { /* boş başlar */ }
  });
}

const ara = document.querySelector<HTMLInputElement>('#ilAra');
const duz = (s: string) => s.toLocaleLowerCase('tr').replace(/[çğıöşüâ]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a' })[c]!);
ara?.addEventListener('input', () => {
  let n = 0;
  document.querySelectorAll<HTMLElement>('.iller li').forEach(l => { const v = duz(l.dataset.ad!).includes(duz(ara.value.trim())); l.hidden = !v; if (v) n++; });
  document.querySelector<HTMLElement>('#ilYok')!.hidden = n > 0;
});
