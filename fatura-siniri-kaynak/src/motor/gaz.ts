import type { Donem, Kurallar, Limit, LimitVerisi } from './turler.ts';
import { AYLAR, ayinGunu, gunFarki, gunNo, gunMetni } from './tarih.ts';
import { DESTEKLENEN_YONTEM, gazKurali, limitBul } from './veri.ts';

const EPS = 1e-9;

export interface AyDilimi { yil: number; ay: number; ad: string; gun: number; limit: Limit | null }
export interface AySonucu extends AyDilimi { tuketim: number; ayLimiti: number; kademe: 1 | 2 }

export type Engel = 'veri-yok' | 'kural-yok' | 'kural-desteklenmiyor';
export interface DonemBilgisi { dilimler: AyDilimi[]; gun: number; enDusukGunluk: number; sinir: number; vekil: boolean; engel: Engel | null }

/** Sayaçtan okunan m³ -> hane başına Sm³. */
export const smEvir = (m3: number, katsayi = 1, hane = 1) => (m3 * katsayi) / hane;

/** Dönemi takvim aylarına böler. İlk okuma günü dahil, son okuma günü hariç. */
export function ayaBol(v: LimitVerisi, il: string, d: Donem): AyDilimi[] {
  const son = gunNo(d.bit), dilimler: AyDilimi[] = [];
  let g = gunNo(d.bas);
  if (son <= g) throw new Error('Dönem sonu başlangıcından sonra olmalı');
  while (g < son) {
    const [yil, ay, gun] = gunMetni(g).split('-').map(Number);
    const n = Math.min(ayinGunu(yil, ay) - gun + 1, son - g);
    dilimler.push({ yil, ay, ad: AYLAR[ay - 1], gun: n, limit: limitBul(v, il, yil, ay) });
    g += n;
  }
  return dilimler;
}

export function donemBilgisi(v: LimitVerisi, k: Kurallar, il: string, d: Donem): DonemBilgisi {
  const dilimler = ayaBol(v, il, d), gun = gunFarki(d.bas, d.bit);
  let engel: Engel | null = null;
  // Dönemin her ayında geçerli kural bilinen yöntem olmalı; değilse eski yöntemle sonuç uydurulmaz.
  for (const a of dilimler) {
    const ayBasi = `${a.yil}-${String(a.ay).padStart(2, '0')}-01`;
    const kural = gazKurali(k, ayBasi < d.bas ? d.bas : ayBasi);
    if (!kural) engel = 'kural-yok';
    else if (kural.yontem !== DESTEKLENEN_YONTEM) engel = 'kural-desteklenmiyor';
  }
  if (!engel && dilimler.some(a => !a.limit)) engel = 'veri-yok';
  const enDusukGunluk = engel ? 0 : Math.min(...dilimler.map(a => a.limit!.gunluk));
  return { dilimler, gun, enDusukGunluk, sinir: enDusukGunluk * gun, vekil: dilimler.some(a => a.limit?.vekil), engel };
}

/** Hane başına toplam Sm³ tüketimi her ay için ayrı değerlendirir. Ay limiti aşılırsa o ayın tamamı Kademe 2. */
export function kademele(b: DonemBilgisi, tuketim: number): AySonucu[] {
  if (b.engel) throw new Error(b.engel);
  const ort = tuketim / b.gun;
  return b.dilimler.map(a => {
    const ay = ort * a.gun, ayLimiti = a.limit!.gunluk * a.gun;
    return { ...a, tuketim: ay, ayLimiti, kademe: ay > ayLimiti + EPS ? 2 : 1 };
  });
}

export interface KalanHak {
  kalanGun: number;
  /** Bütün ayların Kademe 1 kalması için günlük en yüksek tüketim (hane başına Sm³). Negatifse artık mümkün değil. */
  gunluk: number;
  mumkun: boolean;
  aylar: { ad: string; yil: number; gunluk: number; kurtulur: boolean }[];
}
/** kalan günlük hak = (günlük limit x dönem günü - şimdiye kadarki tüketim) / kalan gün */
export function kalanHak(b: DonemBilgisi, tuketim: number, kalanGun: number): KalanHak {
  const hak = (gl: number) => (gl * b.gun - tuketim) / Math.max(1, kalanGun);
  const aylar = b.dilimler.map(a => {
    const g = hak(a.limit!.gunluk);
    return { ad: a.ad, yil: a.yil, gunluk: g, kurtulur: g >= -EPS };
  });
  const gunluk = hak(b.enDusukGunluk);
  return { kalanGun, gunluk, mumkun: gunluk >= -EPS, aylar };
}

/** Vergiler dahil birim fiyatlarla (TL/Sm³) tutar ve hepsinin Kademe 1 olmasına göre fark. Hane sayısı kadar çarpılır. */
export function tutar(aylar: AySonucu[], fiyat1: number, fiyat2: number, hane = 1) {
  const toplam = aylar.reduce((t, a) => t + a.tuketim * (a.kademe === 1 ? fiyat1 : fiyat2), 0) * hane;
  const ucuz = aylar.reduce((t, a) => t + a.tuketim * fiyat1, 0) * hane;
  return { toplam, fark: toplam - ucuz };
}
