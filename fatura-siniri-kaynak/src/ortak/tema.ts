const A = 'fatura-siniri/tema';
export const tema = () => document.documentElement.dataset.tema === 'acik' ? 'acik' : 'koyu';
export function temaYaz(t: 'acik' | 'koyu') {
  document.documentElement.dataset.tema = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'acik' ? '#f6f2ec' : '#0b1020');
  try { localStorage.setItem(A, t); } catch { /* yalnız bu oturumda */ }
}
export const temaDugmesi = (b: Element | null, sonra?: () => void) => b?.addEventListener('click', () => { temaYaz(tema() === 'acik' ? 'koyu' : 'acik'); sonra?.(); });
