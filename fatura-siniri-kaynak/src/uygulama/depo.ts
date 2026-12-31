import type { Okuma } from '../motor/turler.ts';
import type { OncekiYil } from '../motor/elektrik.ts';
import { ayEkle, gecerliTarih } from '../motor/tarih.ts';

export interface ElektrikYili { ilkOkumayaKadar: number | null; onceki: OncekiYil }
export interface Ev {
  id: string; ad: string; il: string; merkezi: boolean; hane: number; katsayi: number | null; muaf: boolean;
  fiyat1: number | null; fiyat2: number | null; sonraki: string; okumalar: Okuma[];
  bildirilen: { donem: string; esikler: number[] };
  elektrik: { muaf: boolean; okumalar: Okuma[]; yillar: Record<string, ElektrikYili> };
}
export interface Durum { surum: 1; secili: string; evler: Ev[]; hatirlatma: { acik: boolean; gun: number; saat: string } }

const ANAHTAR = 'fatura-siniri/v1';
export const kimlik = () => Math.random().toString(36).slice(2, 10);
export const bosDurum = (): Durum => ({ surum: 1, secili: '', evler: [], hatirlatma: { acik: false, gun: 7, saat: '10:00' } });
export const bosYil = (): ElektrikYili => ({ ilkOkumayaKadar: null, onceki: { toplam: null, ulasmaAyi: null, pahalida: false } });
export const yeniEv = (x: Partial<Ev> = {}): Ev => ({
  id: kimlik(), ad: 'Evim', il: '', merkezi: false, hane: 1, katsayi: null, muaf: false, fiyat1: null, fiyat2: null, sonraki: '',
  okumalar: [], bildirilen: { donem: '', esikler: [] }, elektrik: { muaf: false, okumalar: [], yillar: {} }, ...x,
});

type Nesne = Record<string, unknown>;
const nesne = (x: unknown): Nesne => (x && typeof x === 'object' && !Array.isArray(x) ? x as Nesne : {});
const pozitif = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null);
const sifirdan = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null);
const kisa = (x: unknown, y: string) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, 40) : y);
const okumalar = (x: unknown): Okuma[] => (Array.isArray(x) ? x : []).map(nesne)
  .filter(o => gecerliTarih(o.tarih) && sifirdan(o.endeks) !== null)
  .map(o => ({ id: kimlik(), tarih: o.tarih as string, endeks: o.endeks as number, ...(o.fatura === true ? { fatura: true } : {}) }));

/** Yedek dosyası dışarıdan gelir: yalnız bilinen alanlar, doğru türdeyse alınır. */
export function dogrula(ham: unknown, iller: Record<string, string>): Durum {
  const h = nesne(ham);
  if (h.surum !== 1 || !Array.isArray(h.evler)) throw new Error('Bu dosya bir Fatura Sınırı yedeği değil.');
  const evler = h.evler.map(nesne).filter(e => typeof e.il === 'string' && Object.hasOwn(iller, e.il)).map(e => {
    const el = nesne(e.elektrik), o = okumalar(e.okumalar), yillar: Record<string, ElektrikYili> = {};
    for (const [y, d] of Object.entries(nesne(el.yillar))) if (/^20\d\d$/.test(y)) {
      const n = nesne(nesne(d).onceki), ay = pozitif(n.ulasmaAyi);
      yillar[y] = { ilkOkumayaKadar: sifirdan(nesne(d).ilkOkumayaKadar), onceki: { toplam: sifirdan(n.toplam), ulasmaAyi: ay && ay <= 12 ? Math.trunc(ay) : null, pahalida: n.pahalida === true } };
    }
    const b = nesne(e.bildirilen), sonFatura = o.filter(x => x.fatura).map(x => x.tarih).sort().at(-1);
    return yeniEv({
      ad: kisa(e.ad, 'Evim'), il: e.il as string, merkezi: e.merkezi === true, hane: e.merkezi === true ? Math.max(1, Math.trunc(pozitif(e.hane) ?? 1)) : 1,
      katsayi: pozitif(e.katsayi), muaf: e.muaf === true, fiyat1: pozitif(e.fiyat1), fiyat2: pozitif(e.fiyat2), okumalar: o,
      sonraki: gecerliTarih(e.sonraki) ? e.sonraki : sonFatura ? ayEkle(sonFatura) : '',
      bildirilen: { donem: typeof b.donem === 'string' ? b.donem : '', esikler: Array.isArray(b.esikler) ? b.esikler.filter(x => x === 80 || x === 100) : [] },
      elektrik: { muaf: el.muaf === true, okumalar: okumalar(el.okumalar), yillar },
    });
  });
  const ht = nesne(h.hatirlatma), gun = Number(ht.gun);
  const sira = (h.evler as unknown[]).findIndex(e => nesne(e).id === h.secili);
  return {
    surum: 1, evler, secili: (evler[sira] ?? evler[0])?.id ?? '',
    hatirlatma: { acik: ht.acik === true, gun: gun >= 1 && gun <= 7 ? Math.trunc(gun) : 7, saat: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(ht.saat)) ? String(ht.saat) : '10:00' },
  };
}

export function yukle(): Durum {
  try { const s = localStorage.getItem(ANAHTAR); if (s) return JSON.parse(s) as Durum; } catch { /* bozuk kayıt: boş başla */ }
  return bosDurum();
}
/** Kaydedilemezse (dolu ya da kapalı depolama) false döner; çağıran kullanıcıya söyler. */
export function kaydet(d: Durum): boolean {
  try { localStorage.setItem(ANAHTAR, JSON.stringify(d)); return true; } catch { return false; }
}
