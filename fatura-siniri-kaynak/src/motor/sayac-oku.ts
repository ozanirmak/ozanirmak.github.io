export interface OcrSatiri { metin: string; x: number; y: number; g: number; h: number }
export interface Aday { endeks: number; puan: number }

const HARF: Record<string, string> = { O: '0', o: '0', D: '0', Q: '0', I: '1', l: '1', i: '1', '|': '1', Z: '2', S: '5', s: '5', B: '8' };
/**
 * OCR satırlarından sayaç endeksi adayları. Gaz sayacında tam haneler (genelde 5) siyah, ondalıklar (3) kırmızıdır; OCR ikisini
 * bitişik okuyabilir. Önceki endekse yakın ve ondan küçük olmayan aday öne çıkar. Son karar her zaman kullanıcınındır.
 */
export function endeksAdaylari(satirlar: OcrSatiri[], onceki: number | null, gun = 31, gunlukUst = 60): Aday[] {
  const enBuyuk = Math.max(1, ...satirlar.map(s => s.h)), bulunan = new Map<number, number>();
  const ekle = (endeks: number, puan: number) => { if (puan > (bulunan.get(endeks) ?? -Infinity)) bulunan.set(endeks, puan); };
  for (const s of satirlar) {
    const t = s.metin.replace(/[OoDQIli|ZSsB]/g, c => HARF[c]);
    if (/[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/.test(t.replace(/m[³3]?/gi, ''))) continue; // "MADE IN", "Qmax" gibi yazılar
    const boy = s.h / enBuyuk;
    for (const p of t.matchAll(/\d(?:[\s.,]*\d){3,8}/g)) {
      const [, tam, kesir] = /^([\d\s.]*?\d)(?:\s*,\s*(\d{1,3}))?$/.exec(p[0].trim()) ?? [];
      if (!tam) continue;
      const h = tam.replace(/\D/g, ''), secenek: [string, number][] = [[h, 0]];
      if (kesir) secenek[0][1] = 0.6;
      else for (const k of [3, 2, 1]) if (h.length - k >= 4) secenek.push([h.slice(0, -k), h.length - k === 5 ? 0.3 : 0]);
      for (const [r, ek] of secenek) {
        if (r.length > 6) continue;
        const e = Number(r);
        let puan = boy + ek + (r.length === 5 ? 0.3 : 0);
        if (onceki !== null) puan += e < Math.floor(onceki) ? -3 : e - onceki <= Math.max(1, gun) * gunlukUst ? 3 : -2;
        ekle(e, puan);
      }
    }
  }
  return [...bulunan].map(([endeks, puan]) => ({ endeks, puan })).sort((a, b) => b.puan - a.puan).slice(0, 4);
}
