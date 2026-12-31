// Tarihler 'YYYY-AA-GG' metnidir; hesap UTC gün numarasıyla yapılır, saat dilimi karışmaz.
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export function gunNo(t: string): number {
  const p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!p) throw new Error('Geçersiz tarih: ' + t);
  const ms = Date.UTC(+p[1], +p[2] - 1, +p[3]);
  if (new Date(ms).toISOString().slice(0, 10) !== t) throw new Error('Geçersiz tarih: ' + t);
  return ms / 864e5;
}
export const gunMetni = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
export const gunEkle = (t: string, n: number) => gunMetni(gunNo(t) + n);
export const gunFarki = (a: string, b: string) => gunNo(b) - gunNo(a);
export const ayinGunu = (yil: number, ay: number) => new Date(Date.UTC(yil, ay, 0)).getUTCDate();
export const gecerliTarih = (t: unknown): t is string => {
  try { gunNo(String(t)); return typeof t === 'string'; } catch { return false; }
};
/** Telefonun takvimine göre bugün. */
export function bugunMetni(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Bir ay sonrası; 31 Ocak -> 28/29 Şubat. */
export function ayEkle(t: string, n = 1): string {
  const [y, a, g] = t.split('-').map(Number);
  const s = y * 12 + (a - 1) + n, yil = Math.floor(s / 12), ay = (s % 12) + 1;
  return `${yil}-${String(ay).padStart(2, '0')}-${String(Math.min(g, ayinGunu(yil, ay))).padStart(2, '0')}`;
}
export const tarihYaz = (t: string) => `${+t.slice(8)} ${AYLAR[+t.slice(5, 7) - 1]} ${t.slice(0, 4)}`;
export const kisaTarih = (t: string) => `${+t.slice(8)} ${AYLAR[+t.slice(5, 7) - 1].slice(0, 3)}`;
