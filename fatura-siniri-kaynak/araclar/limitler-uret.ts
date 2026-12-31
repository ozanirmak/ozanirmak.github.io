// data/ham/*.txt -> data/limitler.json. İki ayrı kopya Ocak-Ekim'de aynı değilse durur.
import { readFileSync, writeFileSync } from 'node:fs';

const oku = (d: string) => readFileSync(new URL(`../data/ham/${d}`, import.meta.url), 'utf8').trim().split('\n').map(s => {
  const [ad, ...h] = s.split('|');
  const degerler = h.map(x => Number(x.replace(',', '.')));
  if (degerler.length !== 12 || degerler.some(x => !(x > 0))) throw new Error('Bozuk satır: ' + s);
  return { ad, degerler };
});
export const slug = (s: string) => s.toLocaleLowerCase('tr').replace(/[çğıöşüâ]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a' })[c]!).replace(/[^a-z]+/g, '-');

const guncel = oku('referans.txt'), nisan = new Map(oku('botas-2026-04.txt').map(x => [slug(x.ad), x.degerler]));
if (guncel.length !== 81 || nisan.size !== 81) throw new Error('81 il bekleniyordu');
const iller: Record<string, string> = {}, kayitlar = [];
for (const { ad, degerler } of guncel) {
  const il = slug(ad), n = nisan.get(il);
  if (!n) throw new Error('Eşleşmeyen il: ' + ad);
  iller[il] = ad;
  for (let ay = 1; ay <= 12; ay++) {
    if (ay <= 10 && n[ay - 1] !== degerler[ay - 1]) throw new Error(`${ad} ${ay}. ay iki kopyada farklı: ${n[ay - 1]} / ${degerler[ay - 1]}`);
    kayitlar.push({ il, yil: 2026, ay, deger: degerler[ay - 1], kaynak: ay <= 10 ? 'botas-2026-04' : 'botas-2026-10' });
  }
}
const veri = {
  surum: 1, guncelleme: '2026-12-31', iller,
  kaynaklar: {
    'botas-2026-04': {
      ad: 'BOTAŞ, Aylık Tüketim Limitleri (12 ay)', adres: 'https://www.botas.gov.tr/uploads/dosyaYoneticisi/325499-kfu_limitler.pdf', yayim: '2026-04-03',
      not: 'Ocak-Ekim değerleri. Belgenin kendisi 31 Aralık 2026 kontrolünde açılmadı; iki ayrı sitedeki kopyası karşılaştırıldı ve aynı çıktı.',
    },
    'botas-2026-10': {
      ad: 'BOTAŞ, Kasım-Aralık 2026 Aylık Tüketim Limitleri', adres: 'https://www.botas.gov.tr/uploads/dosyaYoneticisi/188939-aylik-tuketim-limitleri1.pdf', yayim: '2026-10-30',
      not: 'Kasım ve Aralık değerleri. Nisan 2026 listesindeki Kasım ve Aralık değerlerinin yerini aldı.',
    },
  },
  kayitlar,
};
const s = JSON.stringify(veri).replace(/\},\{"il"/g, '},\n{"il"');
writeFileSync(new URL('../data/limitler.json', import.meta.url), s + '\n');
console.log(`${kayitlar.length} kayıt, ${Object.keys(iller).length} il`);
