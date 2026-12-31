import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { LimitVerisi, Kurallar, Okuma } from '../src/motor/turler.ts';
import { donemBilgisi, kademele, kalanHak, smEvir, tutar } from '../src/motor/gaz.ts';
import { gazDurumu, yeniEsikler } from '../src/motor/durum.ts';
import { acikDonem, endeksTarihte, kapaliDonemler, okumaDenetle, sonHiz } from '../src/motor/okuma.ts';
import { elektrikDurumu, oncekiYilEtkisi, ucuncuAyBasi } from '../src/motor/elektrik.ts';
import { ayEkle, gunNo } from '../src/motor/tarih.ts';
import { ikiHane, limitBul } from '../src/motor/veri.ts';

const oku = (d: string) => JSON.parse(readFileSync(new URL('../data/' + d, import.meta.url), 'utf8'));
const HEPSI: LimitVerisi = oku('limitler.json'), V: LimitVerisi = { ...HEPSI, kayitlar: HEPSI.kayitlar.filter(k => k.yil === 2026) }, K: Kurallar = oku('kurallar.json');
const yakin = (a: number, b: number, h = 1e-6) => assert.ok(Math.abs(a - b) < h, `${a} ≠ ${b}`);
const testVerisi = (l: Record<number, number>): LimitVerisi => ({
  surum: 1, guncelleme: '', iller: { x: 'X' }, kaynaklar: {},
  kayitlar: Object.entries(l).flatMap(([ay, deger]) => [2026, 2027].map(yil => ({ il: 'x', yil, ay: +ay, deger, kaynak: 't' }))),
});
const kademeler = (v: LimitVerisi, bas: string, bit: string, t: number, il = 'x') => kademele(donemBilgisi(v, K, il, { bas, bit }), t).map(a => a.kademe);

describe('ZORUNLU TESTLER', () => {
  test('1. Aralık 259,35; 1 Aralık - 1 Ocak: 259 Sm³ Kademe 1, 260 Sm³ Kademe 2', () => {
    const v = testVerisi({ 12: 259.35 });
    assert.deepEqual(kademeler(v, '2026-12-01', '2027-01-01', 259), [1]);
    assert.deepEqual(kademeler(v, '2026-12-01', '2027-01-01', 260), [2]);
  });
  const v = testVerisi({ 12: 413.0, 1: 290.29 });
  test('2. 15 Aralık - 15 Ocak, 310 Sm³: Aralık (170) Kademe 1, Ocak (140) Kademe 2', () => {
    const a = kademele(donemBilgisi(v, K, 'x', { bas: '2026-12-15', bit: '2027-01-15' }), 310);
    yakin(a[0].tuketim, 170); yakin(a[1].tuketim, 140);
    assert.deepEqual(a.map(x => x.kademe), [1, 2]);
  });
  test('3. Aynı dönemde iki ay da Kademe 1 için en yüksek toplam 290,16 Sm³', () => {
    const b = donemBilgisi(v, K, 'x', { bas: '2026-12-15', bit: '2027-01-15' });
    assert.equal(ikiHane(b.sinir), 290.16);
    assert.deepEqual(kademele(b, 290.16).map(x => x.kademe), [1, 1]);
    assert.deepEqual(kademele(b, 290.17).map(x => x.kademe), [1, 2]);
  });
  test('4. 10 haneli merkezi sistemde 2.590 Sm³, tek hanede 259 Sm³ ile aynı', () => {
    const b = donemBilgisi(testVerisi({ 12: 259.35 }), K, 'x', { bas: '2026-12-01', bit: '2027-01-01' });
    assert.deepEqual(kademele(b, smEvir(2590, 1, 10)), kademele(b, 259));
    assert.deepEqual(kademele(b, smEvir(2600, 1, 10)).map(x => x.kademe), [2]);
  });
});

describe('gaz', () => {
  test('yayımlanmış gerçek fatura: Ankara, 8 hane, 15 Ekim - 18 Kasım 2026, 1.528,80 Sm³', () => {
    const a = kademele(donemBilgisi(V, K, 'ankara', { bas: '2026-10-15', bit: '2026-11-18' }), 1528.8 / 8);
    assert.deepEqual(a.map(x => x.gun), [17, 17]);
    yakin(a[0].ayLimiti * 8, 337.28); yakin(a[1].ayLimiti * 8, 1286.56);
    assert.deepEqual(a.map(x => x.kademe), [2, 1]);
  });
  test('katsayı uygulanır', () => yakin(smEvir(100, 1.02345), 102.345));
  test('kalan günlük hak', () => {
    const b = donemBilgisi(testVerisi({ 12: 413, 1: 290.29 }), K, 'x', { bas: '2026-12-15', bit: '2027-01-15' });
    const h = kalanHak(b, 160, 15);
    yakin(h.gunluk, (290.16 - 160) / 15); assert.ok(h.mumkun);
    const z = kalanHak(b, 300, 10); // Ocak kaçtı, Aralık kurtulur
    assert.equal(z.mumkun, false);
    assert.deepEqual(z.aylar.map(x => [x.ad, x.kurtulur]), [['Aralık', true], ['Ocak', false]]);
    // Gösterilen hakla bitirilirse sınırın altında kalınır, biraz fazlasıyla aşılır.
    assert.deepEqual(kademele(b, 160 + h.gunluk * 15).map(x => x.kademe), [1, 1]);
    assert.ok(kademele(b, 160 + (h.gunluk + 0.01) * 15).some(x => x.kademe === 2));
  });
  test('tutar: aşan ayın tamamı pahalı fiyattan', () => {
    const b = donemBilgisi(testVerisi({ 12: 259.35 }), K, 'x', { bas: '2026-12-01', bit: '2027-01-01' });
    const t = tutar(kademele(b, 260), 10, 17);
    yakin(t.toplam, 4420); yakin(t.fark, 1820);
  });
  test('şubat, artık yıl ve üç aya yayılan dönem', () => {
    const b = donemBilgisi(V, K, 'eskisehir', { bas: '2028-01-31', bit: '2028-03-02' });
    assert.deepEqual(b.dilimler.map(a => a.gun), [1, 29, 1]);
    assert.equal(b.dilimler[1].limit!.gunluk, ikiHane(299.15 / 29));
  });
  test('veri yoksa sayı üretilmez', () => {
    const b = donemBilgisi(testVerisi({ 12: 259.35 }), K, 'x', { bas: '2026-12-20', bit: '2027-01-20' });
    assert.equal(b.engel, 'veri-yok'); assert.throws(() => kademele(b, 100));
  });
  test('Nisan 2026 öncesi ve bilinmeyen yöntem engellenir', () => {
    assert.equal(donemBilgisi(V, K, 'ankara', { bas: '2026-03-01', bit: '2026-04-01' }).engel, 'kural-yok');
    const yeni = { ...K, gaz: [...K.gaz, { id: 'y', baslangic: '2027-01-01', yontem: 'baska', ad: '', kaynak: '' }] };
    assert.equal(donemBilgisi(V, yeni, 'ankara', { bas: '2026-12-10', bit: '2027-01-10' }).engel, 'kural-desteklenmiyor');
    assert.equal(donemBilgisi(V, yeni, 'ankara', { bas: '2026-12-01', bit: '2027-01-01' }).engel, null);
  });
});

describe('veri', () => {
  test('81 il x 12 ay, her kaydın kaynağı ve yayım tarihi var', () => {
    assert.ok(V.kayitlar.length >= 972); assert.equal(Object.keys(V.iller).length, 81);
    for (const il of Object.keys(V.iller)) for (let ay = 1; ay <= 12; ay++) assert.ok(limitBul(V, il, 2026, ay)!.deger > 5);
    for (const k of V.kayitlar) { const s = V.kaynaklar[k.kaynak]; assert.match(s.adres, /^https:\/\/www\.botas\.gov\.tr\//); gunNo(s.yayim); }
  });
  test('Kasım-Aralık güncel tablodan', () => {
    assert.equal(limitBul(V, 'istanbul', 2026, 12)!.deger, 259.35);
    assert.equal(limitBul(V, 'eskisehir', 2026, 11)!.deger, 284.83);
  });
  test('2027 Ocak, yeni tablo gelene kadar son listeden ve "vekil"', () => {
    const l = limitBul(V, 'eskisehir', 2027, 1)!;
    assert.equal(l.deger, 290.29); assert.equal(l.vekil, true);
    assert.equal(limitBul(V, 'eskisehir', 2026, 12)!.vekil, false);
  });
});

const o = (tarih: string, endeks: number, fatura = false): Okuma => ({ id: tarih, tarih, endeks, fatura });
describe('okuma ve durum', () => {
  const okumalar = [o('2026-12-15', 1000, true), o('2026-12-22', 1070), o('2026-12-29', 1140)];
  const g = { il: 'eskisehir', okumalar, sonraki: '2027-01-15', katsayi: 1, hane: 1 };
  test('hız ve tahmin son okumalardan', () => {
    yakin(sonHiz(okumalar)!, 10);
    const d = gazDurumu(V, K, g, '2026-12-29')!;
    yakin(d.tuketim, 140); yakin(d.tahmin!, 310); yakin(d.kalan!.gunluk, (290.16 - 140) / 17);
    assert.equal(d.kalan!.kalanGun, 17); assert.equal(d.seviye, 'asiyor');
    assert.deepEqual(d.tahminAylar!.map(a => a.kademe), [1, 2]);
  });
  test('okumasız günler hızla doldurulur ve tahmini sayılır', () => {
    const d = gazDurumu(V, K, g, '2026-12-31')!;
    assert.ok(d.bugunTahmini); yakin(d.bugunTuketim, 160); assert.equal(d.kalan!.kalanGun, 15);
  });
  test('yalnız fatura okuması varken hak, dönem başından', () => {
    const d = gazDurumu(V, K, { ...g, okumalar: [okumalar[0]] }, '2026-12-20')!;
    assert.equal(d.hiz, null); assert.equal(d.tahmin, null); yakin(d.kalan!.gunluk, 9.36); assert.equal(d.kalan!.kalanGun, 31);
  });
  test('dönem bitince kalan gün yok', () => {
    const d = gazDurumu(V, K, g, '2027-01-20')!;
    assert.ok(d.donemBitti); assert.equal(d.kalan, null);
  });
  test('merkezi sistem ve katsayı', () => {
    const d = gazDurumu(V, K, { ...g, hane: 10, katsayi: 1.1 }, '2026-12-29')!;
    yakin(d.tuketim, 15.4);
  });
  test('okuma denetimi', () => {
    assert.equal(okumaDenetle(okumalar, '2026-12-30', 1100, '2026-12-31'), 'kucuk');
    assert.equal(okumaDenetle(okumalar, '2026-12-25', 1200, '2026-12-31'), 'buyuk');
    assert.equal(okumaDenetle(okumalar, '2026-12-29', 1150, '2026-12-31'), 'ayni-gun');
    assert.equal(okumaDenetle(okumalar, '2027-01-02', 1150, '2026-12-31'), 'gelecek');
    assert.equal(okumaDenetle(okumalar, '2026-12-31', 11500, '2026-12-31'), 'sicrama');
    assert.equal(okumaDenetle(okumalar, '2026-12-31', 1160, '2026-12-31'), null);
  });
  test('dönemler ve ara endeks', () => {
    const l = [...okumalar, o('2027-01-15', 1310, true)];
    assert.deepEqual(kapaliDonemler(l), [{ bas: '2026-12-15', bit: '2027-01-15', m3: 310 }]);
    assert.equal(acikDonem(l, '2027-02-15')!.basEndeks, 1310);
    assert.deepEqual(endeksTarihte(okumalar, '2026-12-25'), { endeks: 1100, kesin: false });
    assert.equal(endeksTarihte(okumalar, '2026-12-31'), null);
  });
  test('eşikler dönemde bir kez', () => {
    assert.deepEqual(yeniEsikler(0.85, []), [80]); assert.deepEqual(yeniEsikler(1.2, []), [80, 100]);
    assert.deepEqual(yeniEsikler(1.2, [80]), [100]); assert.deepEqual(yeniEsikler(1.2, [80, 100]), []); assert.deepEqual(yeniEsikler(1, [80]), []);
  });
  test('ay ekleme', () => { assert.equal(ayEkle('2027-01-31'), '2027-02-28'); assert.equal(ayEkle('2026-12-15'), '2027-01-15'); });
});

describe('elektrik', () => {
  const bos = { toplam: null, ulasmaAyi: null, pahalida: false };
  test('üçüncü takvim ayı: Haziran 2027 -> 1 Eylül 2027, 31 Temmuz -> 1 Ekim', () => {
    assert.equal(ucuncuAyBasi('2027-06-15'), '2027-09-01'); assert.equal(ucuncuAyBasi('2027-07-31'), '2027-10-01'); assert.equal(ucuncuAyBasi('2026-12-05'), '2027-03-01');
  });
  test('2026 tüketiminin 2027 etkisi', () => {
    const e = (toplam: number, ulasmaAyi: number | null, pahalida = false) => oncekiYilEtkisi(2027, 3000, { toplam, ulasmaAyi, pahalida });
    assert.equal(e(2999, null).durum, 'ucuz-basla');
    assert.equal(e(3000, 10).baslangic, '2027-01-01'); assert.equal(e(3200, 6).baslangic, '2027-01-01');
    assert.equal(e(3050, 12).baslangic, '2027-03-01'); assert.equal(e(3500, null, true).baslangic, '2027-01-01');
    assert.equal(e(2500, null, true).durum, 'ucuz-basla');
  });
  test('yıl içi tüketim, yıl sonu tahmini ve geçiş', () => {
    const d = elektrikDurumu(K, { yil: 2027, okumalar: [o('2027-01-01', 5000), o('2027-04-11', 6000)], ilkOkumayaKadar: 0, onceki: bos, muaf: false })!;
    assert.equal(d.tuketim, 1000); yakin(d.yilSonu!, 3650); assert.equal(d.ulasmaTarihi, '2027-10-28'); assert.equal(d.pahaliBaslangic, '2028-01-01');
    assert.equal(d.seviye, 'asiyor'); assert.equal(d.limit, 3000);
  });
  test('sınır geçilmişse gün iki okuma arasından; muafta tarife değişmez', () => {
    const g = { yil: 2027, okumalar: [o('2027-05-01', 0), o('2027-07-01', 1220)], ilkOkumayaKadar: 2400, onceki: bos, muaf: false };
    const d = elektrikDurumu(K, g)!;
    assert.ok(d.ulasmaKesin); assert.equal(d.ulasmaTarihi, '2027-05-31'); assert.equal(d.pahaliBaslangic, '2027-08-01');
    assert.equal(elektrikDurumu(K, { ...g, muaf: true })!.pahaliBaslangic, null);
  });
  test('gruba daha önce giren yeniden aşınca beklemez', () => {
    const d = elektrikDurumu(K, { yil: 2027, okumalar: [o('2027-05-01', 0), o('2027-07-01', 1220)], ilkOkumayaKadar: 2400, onceki: { toplam: 2000, ulasmaAyi: null, pahalida: true }, muaf: false })!;
    assert.equal(d.pahaliBaslangic, '2027-05-31');
  });
  test('2026 sınırı 4.000 kWh', () => assert.equal(elektrikDurumu(K, { yil: 2026, okumalar: [], ilkOkumayaKadar: 0, onceki: bos, muaf: false })!.limit, 4000));
});
