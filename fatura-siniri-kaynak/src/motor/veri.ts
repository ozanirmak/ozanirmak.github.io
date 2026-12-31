import type { LimitVerisi, Kurallar, Limit } from './turler.ts';
import { ayinGunu } from './tarih.ts';

export const DESTEKLENEN_YONTEM = 'gunluk-ortalama-ayin-tamami';

export const ikiHane = (x: number) => Math.round((x + Number.EPSILON) * 100 + 1e-7) / 100;

/** İlin o ayki limiti. O yılın tablosu yoksa aynı ayın son yayımlanan değeri "vekil" olarak döner; hiç yoksa null. */
export function limitBul(v: LimitVerisi, il: string, yil: number, ay: number): Limit | null {
  const uygun = v.kayitlar.filter(k => k.il === il && k.ay === ay && k.yil <= yil && k.deger > 0)
    .sort((a, b) => b.yil - a.yil)[0];
  if (!uygun) return null;
  return {
    deger: uygun.deger, yil: uygun.yil, vekil: uygun.yil !== yil,
    gunluk: ikiHane(uygun.deger / ayinGunu(yil, ay)), kaynak: uygun.kaynak,
  };
}

/** Tarihte geçerli gaz kuralı (başlangıcı o günü geçmemiş en yeni sürüm). */
export function gazKurali(k: Kurallar, tarih: string) {
  return k.gaz.filter(g => g.baslangic <= tarih).sort((a, b) => (a.baslangic < b.baslangic ? 1 : -1))[0] ?? null;
}
export const elektrikLimiti = (k: Kurallar, yil: number) => k.elektrik.find(e => e.yil === yil) ?? null;
