import type { Kurallar, LimitVerisi, Okuma } from './turler.ts';
import { donemBilgisi, kademele, kalanHak, smEvir, type AySonucu, type DonemBilgisi, type KalanHak } from './gaz.ts';
import { acikDonem, sirala, sonHiz } from './okuma.ts';
import { gunFarki } from './tarih.ts';

export interface GazGirdisi { il: string; okumalar: Okuma[]; sonraki: string; katsayi: number | null; hane: number }
export type Seviye = 'iyi' | 'dikkat' | 'asiyor';
export interface GazDurumu {
  donem: { bas: string; bit: string }; bilgi: DonemBilgisi;
  sonOkuma: Okuma; m3: number;
  /** Hane başına Sm³ */
  tuketim: number; bugunTahmini: boolean; bugunTuketim: number;
  kalan: KalanHak | null; oran: number;
  hiz: number | null; tahmin: number | null; tahminOrani: number | null; tahminAylar: AySonucu[] | null;
  seviye: Seviye; donemBitti: boolean; kesinDegil: boolean;
}

export function gazDurumu(v: LimitVerisi, k: Kurallar, g: GazGirdisi, bugun: string): GazDurumu | null {
  const d = acikDonem(g.okumalar, g.sonraki);
  if (!d) return null;
  const katsayi = g.katsayi || 1, hane = Math.max(1, g.hane);
  const bilgi = donemBilgisi(v, k, g.il, d);
  const sonOkuma = sirala(g.okumalar).findLast(r => r.tarih <= d.bit) ?? g.okumalar[0];
  const m3 = Math.max(0, sonOkuma.endeks - d.basEndeks);
  const tuketim = smEvir(m3, katsayi, hane);
  const hizM3 = sonHiz(g.okumalar), hiz = hizM3 === null ? null : smEvir(hizM3, katsayi, hane);
  const donemBitti = bugun >= d.bit;

  // Son okumadan bugüne geçen günler okumaların hızıyla doldurulur; hız yoksa hak son okumadan başlatılır.
  const bosluk = Math.max(0, gunFarki(sonOkuma.tarih, bugun < d.bit ? bugun : d.bit));
  const bugunTahmini = bosluk > 0 && hiz !== null;
  const bugunTuketim = tuketim + (bugunTahmini ? hiz * bosluk : 0);
  const kalanGun = Math.max(0, gunFarki(bugunTahmini ? (bugun < d.bit ? bugun : d.bit) : sonOkuma.tarih, d.bit));
  const tahmin = hiz === null ? null : tuketim + hiz * gunFarki(sonOkuma.tarih, d.bit);

  const engelsiz = !bilgi.engel;
  const kalan = engelsiz && kalanGun > 0 ? kalanHak(bilgi, bugunTuketim, kalanGun) : null;
  const oran = engelsiz ? bugunTuketim / bilgi.sinir : 0;
  const tahminOrani = engelsiz && tahmin !== null ? tahmin / bilgi.sinir : null;
  const olcu = Math.max(oran, tahminOrani ?? 0);
  return {
    donem: { bas: d.bas, bit: d.bit }, bilgi, sonOkuma, m3, tuketim, bugunTahmini, bugunTuketim, kalan, oran,
    hiz, tahmin, tahminOrani, tahminAylar: engelsiz && tahmin !== null ? kademele(bilgi, tahmin) : null,
    seviye: olcu > 1 + 1e-9 ? 'asiyor' : olcu >= 0.8 ? 'dikkat' : 'iyi', donemBitti,
    kesinDegil: !g.katsayi || bugunTahmini || bilgi.vekil,
  };
}

/** Bildirim eşikleri: dönem başına her eşik bir kez. */
export function yeniEsikler(oran: number | null, bildirilen: number[]): number[] {
  if (oran === null) return [];
  return [80, 100].filter(e => (e === 80 ? oran >= 0.8 : oran > 1 + 1e-9) && !bildirilen.includes(e));
}
