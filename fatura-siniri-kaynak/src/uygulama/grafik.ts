import type { LimitVerisi, Okuma } from '../motor/turler.ts';
import { limitBul } from '../motor/veri.ts';
import { gunFarki, gunMetni, gunNo, kisaTarih } from '../motor/tarih.ts';
import { esc, sayi } from '../ortak/bicim.ts';

/** Okumalar arasındaki günlük ortalama (sütun) ve ilin günlük sınırı (çizgi); ikisi de sayaç m³'ü. */
export function gunlukGrafik(v: LimitVerisi, il: string, okumalar: Okuma[], carpan: number, limitli: boolean, G = 640): string {
  const o = okumalar.slice(-13);
  if (o.length < 2) return '<p class="soluk">Grafik için en az iki okuma gerekir.</p>';
  const Y = 240, sol = 44, alt = 30, ust = 14, bas = o[0].tarih, gun = gunFarki(bas, o.at(-1)!.tarih);
  const ara = o.slice(1).map((r, i) => ({ a: o[i].tarih, b: r.tarih, ort: Math.max(0, r.endeks - o[i].endeks) / gunFarki(o[i].tarih, r.tarih) }));
  const limit: { t: number; g: number }[] = [];
  if (limitli) for (let t = gunNo(bas); t < gunNo(bas) + gun; t++) {
    const [y, m] = gunMetni(t).split('-').map(Number), l = limitBul(v, il, y, m);
    if (l) limit.push({ t: t - gunNo(bas), g: l.gunluk * carpan });
  }
  const tepe = Math.max(...ara.map(x => x.ort), ...limit.map(x => x.g), 1) * 1.12, adim = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(a => tepe / a <= 5) ?? 2000;
  const X = (d: number) => sol + (d / gun) * (G - sol - 6), H = (g: number) => ust + (1 - g / tepe) * (Y - ust - alt);
  let s = `<svg class="grafik" viewBox="0 0 ${G} ${Y}" role="img" aria-label="Okumalar arasında günlük ortalama gaz tüketimi">`;
  for (let g = 0; g <= tepe; g += adim) s += `<line x1="${sol}" x2="${G - 6}" y1="${H(g)}" y2="${H(g)}" stroke="var(--cizgi)" stroke-width="1"/><text x="${sol - 8}" y="${H(g) + 4}" text-anchor="end">${g}</text>`;
  let sonYazi = -99;
  for (const x of ara) {
    const x1 = X(gunFarki(bas, x.a)) + 1, x2 = X(gunFarki(bas, x.b)) - 1, y = H(x.ort), r = Math.min(4, (x2 - x1) / 2, H(0) - y);
    s += `<path d="M${x1} ${H(0)}V${y + r}q0 ${-r} ${r} ${-r}H${x2 - r}q${r} 0 ${r} ${r}V${H(0)}z" fill="var(--camgobegi)"><title>${esc(`${kisaTarih(x.a)} - ${kisaTarih(x.b)}: günde ${sayi(x.ort, 1)} m³`)}</title></path>`;
    if (x1 - sonYazi > 62) { s += `<text x="${x1}" y="${Y - 8}">${kisaTarih(x.a)}</text>`; sonYazi = x1; }
  }
  if (limit.length) s += `<path d="${limit.map((l, i) => `${i ? 'L' : 'M'}${X(l.t).toFixed(1)} ${H(l.g).toFixed(1)}L${X(l.t + 1).toFixed(1)} ${H(l.g).toFixed(1)}`).join('')}" fill="none" stroke="var(--turuncu)" stroke-width="3"/>`;
  return s + `</svg><p class="kucuk satir"><span><span style="display:inline-block;width:.9em;height:.9em;border-radius:3px;background:var(--camgobegi)"></span> Günlük tüketim (m³)</span>${limit.length ? '<span><span style="display:inline-block;width:1.4em;height:3px;vertical-align:middle;background:var(--turuncu)"></span> Günlük sınır</span>' : ''}</p>`;
}
