/*
 * endeksTarihte: Kombi Takip projesinden uyarlanmıştır (MIT).
 * Copyright (c) 2026 Aytuğ Oğuz, Onur Oğuz — https://github.com/aytugoguz/kombi-takip
 * Lisans metni: UCUNCU-TARAF.md
 */
import type { Donem, Okuma } from './turler.ts';
import { ayEkle, gunFarki, gunEkle } from './tarih.ts';

export const sirala = (o: Okuma[]) => [...o].sort((a, b) => (a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0));

/** Tarihteki endeksi okumalar arasından doğrusal bulur; aralığın dışındaysa null. */
export function endeksTarihte(okumalar: Okuma[], tarih: string): { endeks: number; kesin: boolean } | null {
  const o = sirala(okumalar);
  let once: Okuma | undefined, sonra: Okuma | undefined;
  for (const r of o) { if (r.tarih <= tarih) once = r; else { sonra = r; break; } }
  if (once?.tarih === tarih) return { endeks: once.endeks, kesin: true };
  if (once && sonra) {
    const oran = gunFarki(once.tarih, tarih) / gunFarki(once.tarih, sonra.tarih);
    return { endeks: once.endeks + (sonra.endeks - once.endeks) * oran, kesin: false };
  }
  return null;
}

/** Son okumaların günlük hızı (m³/gün): son okumadan geriye en az 14 günlük, yoksa eldeki bütün aralık. */
export function sonHiz(okumalar: Okuma[], pencere = 14): number | null {
  const o = sirala(okumalar), son = o.at(-1);
  if (!son || o.length < 2) return null;
  const hedef = gunEkle(son.tarih, -pencere);
  const bas = o.findLast(r => r.tarih <= hedef) ?? o[0];
  const gun = gunFarki(bas.tarih, son.tarih);
  return gun > 0 ? Math.max(0, son.endeks - bas.endeks) / gun : null;
}

/** Açık dönem: son fatura okumasıyla başlar, beklenen okuma tarihiyle biter. */
export function acikDonem(okumalar: Okuma[], sonraki: string): (Donem & { basEndeks: number }) | null {
  const f = sirala(okumalar).findLast(r => r.fatura);
  if (!f) return null;
  return { bas: f.tarih, basEndeks: f.endeks, bit: sonraki > f.tarih ? sonraki : ayEkle(f.tarih) };
}

/** Kapanmış dönemler: art arda gelen fatura okumaları. */
export function kapaliDonemler(okumalar: Okuma[]) {
  const f = sirala(okumalar).filter(r => r.fatura);
  return f.slice(1).map((r, i) => ({ bas: f[i].tarih, bit: r.tarih, m3: r.endeks - f[i].endeks })).filter(d => d.m3 >= 0);
}

export type OkumaSorunu = 'kucuk' | 'buyuk' | 'ayni-gun' | 'gelecek' | 'sicrama';
/** Yeni okumayı komşularıyla karşılaştırır. */
export function okumaDenetle(okumalar: Okuma[], tarih: string, endeks: number, bugun: string, gunlukUst = 60): OkumaSorunu | null {
  if (tarih > bugun) return 'gelecek';
  const o = sirala(okumalar);
  if (o.some(r => r.tarih === tarih)) return 'ayni-gun';
  const once = o.findLast(r => r.tarih < tarih), sonra = o.find(r => r.tarih > tarih);
  if (once && endeks < once.endeks) return 'kucuk';
  if (sonra && endeks > sonra.endeks && !sonra.fatura) return 'buyuk';
  if (once && (endeks - once.endeks) / gunFarki(once.tarih, tarih) > gunlukUst) return 'sicrama';
  return null;
}
