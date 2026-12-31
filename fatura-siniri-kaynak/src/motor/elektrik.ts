import type { Kurallar, Okuma } from './turler.ts';
import { gunEkle, gunFarki, gunNo, gunMetni } from './tarih.ts';
import { elektrikLimiti } from './veri.ts';
import { sirala } from './okuma.ts';

/** Sınıra ulaşılan ayı izleyen üçüncü takvim ayının ilk günü (Tebliğ m. 8/3). */
export function ucuncuAyBasi(tarih: string): string {
  const [y, a] = tarih.split('-').map(Number), s = y * 12 + (a - 1) + 3;
  return `${Math.floor(s / 12)}-${String((s % 12) + 1).padStart(2, '0')}-01`;
}

export interface OncekiYil {
  /** Önceki takvim yılının toplam tüketimi (kWh) */
  toplam: number | null;
  /** Bu yılın sınırına önceki yıl içinde ulaşılan ay (1-12) */
  ulasmaAyi: number | null;
  /** Önceki yıl zaten pahalı tarifede miydi */
  pahalida: boolean;
}
export interface OncekiYilEtkisi { durum: 'bilinmiyor' | 'ucuz-basla' | 'pahali-basla' | 'gecis'; baslangic: string | null; aciklama: string }

/** Önceki yılın tüketimi bu yılın sınırıyla karşılaştırılır; sınıra eşit tüketim de yüksek gruptur (Tebliğ m. 4). */
export function oncekiYilEtkisi(yil: number, limit: number, o: OncekiYil): OncekiYilEtkisi {
  const yb = `${yil}-01-01`;
  if (o.toplam === null) return { durum: 'bilinmiyor', baslangic: null, aciklama: `${yil - 1} toplam tüketimini girersen ${yil} başındaki tarifeni gösterebilirim.` };
  if (o.toplam < limit) return { durum: 'ucuz-basla', baslangic: null, aciklama: `${yil - 1} tüketimin ${yil} sınırının altında. ${yil} yılına düşük tarifeyle başlarsın.` };
  if (o.pahalida) return { durum: 'pahali-basla', baslangic: yb, aciklama: `${yil - 1} yılında pahalı tarifedeydin ve toplamın ${yil} sınırının altına inmedi. Pahalı tarife ${yil} boyunca sürer.` };
  if (o.ulasmaAyi === null) return { durum: 'gecis', baslangic: null, aciklama: `${yil - 1} tüketimin ${yil} sınırına ulaşmış. Pahalı tarife yılın ilk üç ayı içinde başlar; hangi ay ulaştığını seçersen tarihi gösteririm.` };
  const t = ucuncuAyBasi(`${yil - 1}-${String(o.ulasmaAyi).padStart(2, '0')}-01`), bas = t < yb ? yb : t;
  return { durum: bas === yb ? 'pahali-basla' : 'gecis', baslangic: bas, aciklama: `${yil - 1} tüketimin ${yil} sınırına ulaşmış.` };
}

export interface ElektrikGirdisi {
  yil: number; okumalar: Okuma[];
  /** 1 Ocak ile ilk okuma arasındaki tüketim (faturada yazan yıl içi toplam) */
  ilkOkumayaKadar: number;
  onceki: OncekiYil; muaf: boolean;
}
export interface ElektrikDurumu {
  limit: number; tuketim: number; sonTarih: string | null; gunlukOrt: number | null; yilSonu: number | null;
  ulasmaTarihi: string | null; ulasmaKesin: boolean; pahaliBaslangic: string | null; onceki: OncekiYilEtkisi;
  gunlukHak: number | null; seviye: 'iyi' | 'dikkat' | 'asiyor';
}
export function elektrikDurumu(k: Kurallar, g: ElektrikGirdisi): ElektrikDurumu | null {
  const kural = elektrikLimiti(k, g.yil);
  if (!kural) return null;
  const limit = kural.limit, yb = `${g.yil}-01-01`, ys = `${g.yil + 1}-01-01`;
  const o = sirala(g.okumalar).filter(r => r.tarih >= yb && r.tarih < ys);
  const onceki = oncekiYilEtkisi(g.yil, limit, g.onceki);
  const ilk = o[0], son = o.at(-1);
  const birikim = (r: Okuma) => g.ilkOkumayaKadar + Math.max(0, r.endeks - ilk.endeks);
  const tuketim = son ? birikim(son) : 0;
  const gecen = son ? gunFarki(yb, son.tarih) : 0;
  const gunlukOrt = gecen > 0 ? tuketim / gecen : null;
  const kalanGun = son ? gunFarki(son.tarih, ys) : 0;
  const yilSonu = gunlukOrt === null ? null : tuketim + gunlukOrt * kalanGun;

  // Sınıra ulaşma günü: geçilmişse iki okuma arasından, geçilmemişse yıl ortalamasıyla tahmin.
  let ulasmaTarihi: string | null = null;
  const ulasmaKesin = !!son && tuketim >= limit;
  if (ulasmaKesin) {
    const i = o.findIndex(r => birikim(r) >= limit);
    const once = i > 0 ? { t: o[i - 1].tarih, b: birikim(o[i - 1]) } : { t: yb, b: 0 }, b = birikim(o[i]);
    ulasmaTarihi = gunMetni(Math.floor(gunNo(once.t) + (b > once.b ? (limit - once.b) / (b - once.b) : 0) * gunFarki(once.t, o[i].tarih)));
  } else if (son && gunlukOrt && yilSonu! >= limit) {
    ulasmaTarihi = gunEkle(son.tarih, Math.floor((limit - tuketim) / gunlukOrt));
    if (ulasmaTarihi >= ys) ulasmaTarihi = gunEkle(ys, -1);
  }
  // Gruba daha önce girip çıkan abonede bekleme yoktur (Tebliğ m. 8/3).
  const yilIci = ulasmaTarihi ? (g.onceki.pahalida ? ulasmaTarihi : ucuncuAyBasi(ulasmaTarihi)) : null;
  const adaylar = [onceki.baslangic, yilIci].filter((x): x is string => !!x).sort();
  const oran = Math.max(tuketim, yilSonu ?? 0) / limit;
  return {
    limit, tuketim, sonTarih: son?.tarih ?? null, gunlukOrt, yilSonu, ulasmaTarihi, ulasmaKesin,
    pahaliBaslangic: g.muaf ? null : adaylar[0] ?? null, onceki,
    gunlukHak: son && kalanGun > 0 && tuketim < limit ? (limit - tuketim) / kalanGun : null,
    seviye: g.muaf ? 'iyi' : oran >= 1 ? 'asiyor' : oran >= 0.8 ? 'dikkat' : 'iyi',
  };
}
