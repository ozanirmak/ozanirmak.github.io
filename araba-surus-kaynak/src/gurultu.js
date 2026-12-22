// Tohumlu gürültü: hem tarayıcıda hem Node testinde aynı arazi çıkar.
export const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const kis = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const yum = (a, b, x) => { const t = kis((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const kar = (a, b, t) => a + (b - a) * t;
export function gurultu(tohum) {
  const r = rng(tohum), p = new Uint8Array(512), g = new Float32Array(512);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) { p[i + 256] = p[i]; const a = r() * 6.2832; g[2 * i] = Math.cos(a); g[2 * i + 1] = Math.sin(a); }
  const n2 = (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, a = X & 255, b = Y & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const d = (h, dx, dy) => g[2 * h] * dx + g[2 * h + 1] * dy;
    const A = p[p[a] + b], B = p[p[a + 1] + b], C = p[p[a] + b + 1], D = p[p[a + 1] + b + 1];
    const q = d(A, fx, fy), w = d(B, fx - 1, fy), e = d(C, fx, fy - 1), z = d(D, fx - 1, fy - 1);
    return 1.5 * (q + u * (w - q) + v * (e - q + u * (q - w - e + z)));
  };
  const fbm = (x, y, o = 5, k = 0.5) => { let s = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); n += a; a *= k; const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t + 7.3; } return s / n; };
  const sirt = (x, y, o = 5) => { let s = 0, a = 1, n = 0, w = 1; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(n2(x, y)); v *= v * w; w = kis(v * 1.6); s += a * v; n += a; a *= 0.5; const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t + 3.1; } return s / n; };
  return { n2, fbm, sirt };
}
