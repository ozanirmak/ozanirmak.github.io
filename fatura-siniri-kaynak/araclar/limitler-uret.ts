// data/ham/*.txt -> data/limitler.json. İki ayrı kopya Ocak-Ekim'de aynı değilse durur.
import { readFileSync, writeFileSync } from 'node:fs';

const oku = (d: string) => readFileSync(new URL(`../data/ham/${d}`, import.meta.url), 'utf8').trim().split('\n').map(s => {
  const [ad, ...h] = s.split('|');
  const degerler = h.map(x => Number(x.replace(',', '.')));
  if (degerler.length !== 12 || degerler.some(x => !(x > 0))) throw new Error('Bozuk satır: ' + s);
  return { ad, degerler };
});
export const slug = (s: string) => s.toLocaleLowerCase('tr').replace(/[çğıöşüâ]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a' })[c]!).replace(/[^a-z]+/g, '-');

// Yeni tablo gelince data/ham/ altına dosyasını koy ve buraya bir satır ekle; aynı ay ve yıl için sonraki satır öncekini ezer.
const TABLOLAR: { dosya: string; yil: number; ilkAy: number; sonAy: number; kaynak: string }[] = [
  { dosya: 'referans.txt', yil: 2026, ilkAy: 1, sonAy: 10, kaynak: 'botas-2026-04' },
  { dosya: 'referans.txt', yil: 2026, ilkAy: 11, sonAy: 12, kaynak: 'botas-2026-10' },
];
const KONTROL = '2026-12-31';

const guncel = oku('referans.txt'), nisan = new Map(oku('botas-2026-04.txt').map(x => [slug(x.ad), x.degerler]));
if (nisan.size !== 81) throw new Error('81 il bekleniyordu');
const iller: Record<string, string> = Object.fromEntries(guncel.map(x => [slug(x.ad), x.ad]));
for (const { ad, degerler } of guncel) degerler.slice(0, 10).forEach((d, i) => {
  if (nisan.get(slug(ad))?.[i] !== d) throw new Error(`${ad} ${i + 1}. ay iki kopyada farklı`);
});
const tekil = new Map<string, { il: string; yil: number; ay: number; deger: number; kaynak: string }>();
for (const t of TABLOLAR) {
  const satirlar = oku(t.dosya);
  if (satirlar.length !== 81 || satirlar.some(x => !iller[slug(x.ad)])) throw new Error(t.dosya + ': 81 il eşleşmedi');
  for (const x of satirlar) for (let ay = t.ilkAy; ay <= t.sonAy; ay++) tekil.set(`${slug(x.ad)}-${t.yil}-${ay}`, { il: slug(x.ad), yil: t.yil, ay, deger: x.degerler[ay - 1], kaynak: t.kaynak });
}
const kayitlar = [...tekil.values()].sort((a, b) => a.il.localeCompare(b.il) || a.yil - b.yil || a.ay - b.ay);
const veri = {
  surum: 1, guncelleme: KONTROL, iller,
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
