export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const sayi = (x: number, h = 2) => x.toLocaleString('tr-TR', { minimumFractionDigits: h, maximumFractionDigits: h });
export const sade = (x: number, h = 3) => x.toLocaleString('tr-TR', { maximumFractionDigits: h });
export const yuzde = (x: number) => '%' + Math.round(x * 100).toLocaleString('tr-TR');
/** Hak yukarı yuvarlanmaz; gösterilen sayıya uyan kişi sınırı aşmasın. */
export const asagi = (x: number, h = 1) => Math.floor(x * 10 ** h + 1e-7) / 10 ** h;

/** Türkçe yazılmış sayı: "12.345,6" ve "12345,6". `nokta: 'ondalik'` ise tek nokta ondalık sayılır (katsayı, fiyat). */
export function sayiOku(s: string, nokta: 'binlik' | 'ondalik' = 'binlik'): number | null {
  let t = s.trim().replace(/\s/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (nokta === 'binlik' && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

export const tambur = (metin: string) => {
  const v = metin.indexOf(',');
  return `<span class="tambur" role="img" aria-label="${metin}">${[...metin].map((c, i) => c === ',' ? '<b aria-hidden="true">,</b>' : `<i aria-hidden="true"${v >= 0 && i > v ? ' class="ondalik"' : ''}>${c}</i>`).join('')}</span>`;
};

const cizim = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const simge = {
  iyi: cizim('<circle cx="12" cy="12" r="9.5"/><path d="m7.5 12.5 3 3 6-6.5"/>'),
  dikkat: cizim('<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.4v.1"/>'),
  asiyor: cizim('<path d="M8 2.5h8L21.5 8v8L16 21.5H8L2.5 16V8z"/><path d="M12 7v6M12 16.6v.1"/>'),
  gaz: cizim('<path d="M12 3c1 4 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.500 2-4.500.3 1.500 1 2.300 2 2.800C10 9 10.500 6 12 3z"/>'),
  elektrik: cizim('<path d="M13 2.500 4.500 14H11l-1 7.500L18.500 10H12z"/>'),
  ekle: cizim('<path d="M12 5v14M5 12h14"/>'),
  gecmis: cizim('<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>'),
  ayar: cizim('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>'),
  tema: cizim('<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500a8.500 8.500 0 0 1 0 17z" fill="currentColor"/>'),
  kamera: cizim('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/>'),
};
