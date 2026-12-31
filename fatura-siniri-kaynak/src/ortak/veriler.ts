import type { Kurallar, LimitVerisi } from '../motor/turler.ts';
import limitler from '../../data/limitler.json';
import kurallar from '../../data/kurallar.json';

export const SITE = 'https://ozanirmak.github.io/fatura-siniri/';
const ANAHTAR = 'fatura-siniri/veri';
export const veri: { limitler: LimitVerisi; kurallar: Kurallar } = { limitler, kurallar };

const gecerli = (l: LimitVerisi, k: Kurallar) =>
  l?.surum === 1 && k?.surum === 1 && Object.keys(l.iller).length === 81 && l.kayitlar.length >= 972 &&
  l.kayitlar.every(x => typeof x.il === 'string' && x.deger > 0 && x.ay >= 1 && x.ay <= 12 && x.yil >= 2026 && !!l.kaynaklar[x.kaynak]) &&
  Object.values(l.kaynaklar).every(x => x.adres.startsWith('https://')) && k.gaz.every(x => x.kaynak.startsWith('https://') && !!x.yontem) && k.elektrik.every(x => x.limit > 0);
function uygula(l: LimitVerisi, k: Kurallar): boolean {
  if (!gecerli(l, k) || (l.guncelleme <= veri.limitler.guncelleme && k.guncelleme <= veri.kurallar.guncelleme)) return false;
  veri.limitler = l; veri.kurallar = k;
  return true;
}
/** Kurulu uygulama yeni BOTAŞ tablosunu siteden alır. Yalnız herkese açık iki dosya indirilir; kullanıcı verisi gönderilmez. */
export async function verileriYenile(): Promise<boolean> {
  try { const s = JSON.parse(localStorage.getItem(ANAHTAR) ?? 'null'); if (s) uygula(s.l, s.k); } catch { /* önbellek bozuk */ }
  try {
    const al = async (d: string) => { const r = await fetch(SITE + 'data/' + d, { cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
    const [l, k] = await Promise.all([al('limitler.json'), al('kurallar.json')]);
    if (!uygula(l, k)) return false;
    localStorage.setItem(ANAHTAR, JSON.stringify({ l, k }));
    return true;
  } catch { return false; }
}
