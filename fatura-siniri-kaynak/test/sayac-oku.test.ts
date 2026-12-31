import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endeksAdaylari } from '../src/motor/sayac-oku.ts';
import { sayiOku, asagi, tambur } from '../src/ortak/bicim.ts';
import { haftalikIcs } from '../src/ortak/ics.ts';
import { dogrula, yeniEv } from '../src/uygulama/depo.ts';

const s = (metin: string, h = 100) => ({ metin, x: 0, y: 0, g: 100, h });
test('tam ve ondalık haneler bitişik okununca tam kısım seçilir', () => {
  assert.equal(endeksAdaylari([s('G4 Qmax 6 m3/h', 30), s('No 20413377', 30), s('12541386')], 12535, 1)[0].endeks, 12541);
  assert.equal(endeksAdaylari([s('12541,386 m³')], null)[0].endeks, 12541);
  assert.equal(endeksAdaylari([s('0 4 7 1 2'), s('2019', 20)], 4700, 10)[0].endeks, 4712);
  assert.equal(endeksAdaylari([s('O4712')], 4700, 10)[0].endeks, 4712);
});
test('önceki okumadan küçük aday öne geçmez; rakam yoksa aday yok', () => {
  assert.equal(endeksAdaylari([s('11111'), s('12600', 60)], 12535, 10)[0].endeks, 12600);
  assert.deepEqual(endeksAdaylari([s('MADE IN TURKEY'), s('m³')], null), []);
});
test('Türkçe sayı', () => {
  assert.equal(sayiOku('12.345'), 12345); assert.equal(sayiOku('12.345,678'), 12345.678); assert.equal(sayiOku('12345,6'), 12345.6);
  assert.equal(sayiOku('1.025', 'ondalik'), 1.025); assert.equal(sayiOku('12a'), null); assert.equal(sayiOku('-5'), null); assert.equal(sayiOku(''), null);
  assert.equal(asagi(9.87), 9.8); assert.equal(asagi(9.3), 9.3); assert.match(tambur('9,8'), /ondalik">8/);
});
test('takvim dosyası haftalık ve ileri tarihli', () => {
  const i = haftalikIcs(7, '10:00', new Date(2026, 11, 31, 9, 0));
  assert.match(i, /DTSTART:20270103T100000/); assert.match(i, /RRULE:FREQ=WEEKLY;BYDAY=SU/);
  assert.match(haftalikIcs(4, '10:00', new Date(2026, 11, 31, 9, 0)), /DTSTART:20261231T100000/);
  assert.match(haftalikIcs(4, '08:00', new Date(2026, 11, 31, 9, 0)), /DTSTART:20270107T080000/);
  for (const l of i.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
});
test('yedek: gidiş dönüş aynı, bozuk alanlar atılır', () => {
  const ev = yeniEv({ il: 'ankara', merkezi: true, hane: 8, katsayi: 1.02, sonraki: '2027-01-15', okumalar: [{ id: 'a', tarih: '2026-12-15', endeks: 100, fatura: true }] });
  const d = { surum: 1, secili: ev.id, evler: [ev], hatirlatma: { acik: true, gun: 3, saat: '09:30' } }, y = dogrula(JSON.parse(JSON.stringify(d)), { ankara: 'Ankara' });
  assert.equal(y.evler[0].hane, 8); assert.equal(y.evler[0].okumalar[0].endeks, 100); assert.equal(y.secili, y.evler[0].id); assert.deepEqual(y.hatirlatma, d.hatirlatma);
  const z = dogrula({ surum: 1, evler: [{ il: 'ankara', hane: -3, katsayi: 'x', sonraki: '"><img>', okumalar: [{ tarih: '2026-13-40', endeks: 5 }, { tarih: '2026-12-01', endeks: -1 }, { tarih: '2026-12-02', endeks: 7, fatura: true }] }, { il: 'atlantis' }] }, { ankara: 'Ankara' });
  assert.equal(z.evler.length, 1); assert.equal(z.evler[0].okumalar.length, 1); assert.equal(z.evler[0].katsayi, null); assert.equal(z.evler[0].sonraki, '2027-01-02');
  assert.throws(() => dogrula({ a: 1 }, {})); assert.throws(() => dogrula(null, {}));
});
