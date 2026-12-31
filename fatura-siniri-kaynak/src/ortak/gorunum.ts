import type { GazDurumu } from '../motor/durum.ts';
import { tarihYaz } from '../motor/tarih.ts';
import { asagi, sayi, simge, tambur, yuzde } from './bicim.ts';

export const DURUM_YAZISI = { iyi: 'Sınırın altındasın', dikkat: 'Sınıra yaklaşıyorsun', asiyor: 'Bu hızla sınır aşılacak' } as const;
export const durumSatiri = (s: keyof typeof DURUM_YAZISI, yazi: string = DURUM_YAZISI[s]) => `<p class="durum s-${s}">${simge[s]}<span>${yazi}</span></p>`;

export const ENGEL_YAZISI: Record<string, string> = {
  'veri-yok': 'Bu ilin bu dönem için BOTAŞ limiti elimizde yok (veri yok). Sayı uydurmamak için sonuç göstermiyoruz.',
  'kural-yok': 'Kademeli tarife 4 Nisan 2026’da başladı. Daha eski dönemler hesaplanmaz.',
  'kural-desteklenmiyor': 'BOTAŞ’ın hesap kuralı değişti. Yanlış sonuç vermemek için hesap durduruldu; uygulamanın yeni sürümünü kur.',
};

/** Ana sonuç: günde en fazla kaç m³. `carpan`: hane başına Sm³'ten sayaçtaki m³'e. */
export function anaSonuc(d: GazDurumu, katsayi: number | null, hane: number): string {
  if (d.bilgi.engel) return `<div class="uyari s-dikkat">${durumSatiri('dikkat', d.bilgi.engel === 'veri-yok' ? 'Veri yok' : 'Hesaplanamıyor')}<p>${ENGEL_YAZISI[d.bilgi.engel]}</p></div>`;
  const carpan = Math.max(1, hane) / (katsayi || 1), sayacta = (sm: number) => sm * carpan;
  let p = '';
  if (d.donemBitti || !d.kalan) {
    p += `<div class="uyari s-dikkat">${durumSatiri('dikkat', 'Dönem bitti')}<p>Beklenen okuma tarihi ${tarihYaz(d.donem.bit)} idi. Yeni faturandaki okuma tarihini ve endeksi gir, yeni dönem başlasın.</p></div>`;
  } else if (d.kalan.mumkun) {
    p += `<div class="tambur-sar">${tambur(sayi(asagi(sayacta(d.kalan.gunluk)), 1))}<span class="tambur-birim">m³<br>günde en fazla</span></div>`;
    if (hane > 1) p += `<p class="soluk">Bina sayacı için. Hane başına günde ${sayi(asagi(d.kalan.gunluk), 1)} Sm³.</p>`;
    p += durumSatiri(d.seviye);
    if (d.hiz !== null && d.seviye === 'asiyor') p += `<p>Son okumalara göre günde ${sayi(sayacta(d.hiz), 1)} m³ yakıyorsun. Sınırın altında kalmak için günde ${sayi(sayacta(d.hiz - d.kalan.gunluk), 1)} m³ azaltman gerekir.</p>`;
  } else {
    const kurtulan = d.kalan.aylar.filter(a => a.kurtulur);
    p += `<div class="uyari s-asiyor">${durumSatiri('asiyor', 'Bu dönem artık sınırın altında kalınamaz')}` +
      (kurtulan.length
        ? `<p>${kurtulan.map(a => `<strong>${a.ad} hâlâ kurtulabilir:</strong> günde en fazla ${sayi(asagi(sayacta(a.gunluk)), 1)} m³ yakarsan ${a.ad} ayının tamamı Kademe 1 kalır.`).join('<br>')}</p>`
        : '<p>Dönemdeki bütün aylar Kademe 2’ye geçti.</p>') + '</div>';
  }
  return p;
}

export function dolulukCubugu(d: GazDurumu, katsayi: number | null, hane: number): string {
  if (d.bilgi.engel) return '';
  const c = Math.max(1, hane) / (katsayi || 1), t = d.tahminOrani ?? 0, tepe = Math.max(1, d.oran, t) * (Math.max(d.oran, t) > 1 ? 1.04 : 1);
  const y = (x: number) => Math.min(100, (x / tepe) * 100).toFixed(2) + '%';
  return `<div class="cubuk s-${d.seviye}"><div class="cubuk-ray" role="img" aria-label="Sınırın ${yuzde(d.oran)} kadarı doldu${d.tahminOrani !== null ? `, dönem sonu tahmini ${yuzde(t)}` : ''}">` +
    (t > d.oran ? `<div class="cubuk-tahmin" style="width:${y(t)}"></div>` : '') + `<div class="cubuk-dolu" style="width:${y(d.oran)}"></div>` + (tepe > 1 ? `<div class="cubuk-sinir" style="left:${y(1)}"></div>` : '') +
    `</div><div class="satir ayri kucuk"><span><strong>${yuzde(d.oran)}</strong> doldu${d.bugunTahmini ? ' (tahmini)' : ''}</span><span class="soluk">Sınır <span class="rakam">${sayi(d.bilgi.sinir * c, 1)}</span> m³</span></div></div>`;
}

export function aylarTablosu(d: GazDurumu, katsayi: number | null, hane: number): string {
  if (d.bilgi.engel) return '';
  const c = Math.max(1, hane) / (katsayi || 1);
  return `<div class="tablo-kap"><table class="aylar"><thead><tr><th>Ay</th><th class="s">Sınır m³</th><th class="s">Tahmin m³</th><th>Sonuç</th></tr></thead><tbody>` +
    d.bilgi.dilimler.map((a, i) => {
      const t = d.tahminAylar?.[i];
      return `<tr><td>${a.ad}<br><span class="soluk kucuk">${a.gun} gün</span></td><td class="s">${sayi(a.limit!.gunluk * a.gun * c, 1)}</td><td class="s">${t ? sayi(t.tuketim * c, 1) : '–'}</td><td>${t ? `<span class="rozet k${t.kademe}">Kademe ${t.kademe}</span>` : '–'}</td></tr>`;
    }).join('') + '</tbody></table></div>';
}

/** Sonucun neden kesin olmadığını söyler. */
export function tahminiNotlari(d: GazDurumu, katsayi: number | null): string {
  const n: string[] = [];
  if (!katsayi) n.push('Düzeltme katsayısı girilmedi, 1 alındı. Sonuç <strong>tahminî</strong>.');
  if (d.bilgi.vekil) n.push(`${[...new Set(d.bilgi.dilimler.filter(a => a.limit?.vekil).map(a => `${a.ad} ${a.yil}`))].join(', ')} için BOTAŞ’ın yeni tablosu henüz yok. Son listedeki aynı ayın değeri kullanıldı; tablo çıkınca değişebilir.`);
  if (d.bugunTahmini) n.push(`Son okuma ${tarihYaz(d.sonOkuma.tarih)}. Bugüne kadarki tüketim okumalarının hızıyla tahmin edildi; bugünkü endeksi girersen kesinleşir.`);
  return n.length ? `<ul class="kucuk soluk" style="margin:0;padding-left:1.2rem;display:grid;gap:.35rem">${n.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
}
