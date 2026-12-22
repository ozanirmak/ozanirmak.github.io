// Arazi ve yol üretimi. Three.js kullanmaz; fizik ve çizim aynı veriyi okur.
import { gurultu, kis, yum, kar } from './gurultu.js';

export const L = 1800, N = 1025, H = L / (N - 1); // arazi karesi, metre
const ADIM = 2; // yol örnek aralığı

// Kapalı yol: denetim noktalarından eşit aralıklı örnekler (x, y, z, sağ yön, eğim, eğrilik)
function yolKur(noktalar, gen, yatir = 0.05) {
  const M = noktalar.length, ham = [], b = (a, i) => a[((i % M) + M) % M];
  for (let i = 0; i < M; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, t2 = t * t, t3 = t2 * t, w = [(1 - 3 * t + 3 * t2 - t3) / 6, (4 - 6 * t2 + 3 * t3) / 6, (1 + 3 * t + 3 * t2 - 3 * t3) / 6, t3 / 6], p = [0, 0, 0];
    for (let j = 0; j < 4; j++) for (let e = 0; e < 3; e++) p[e] += w[j] * b(noktalar, i + j - 1)[e];
    ham.push(p);
  }
  const uz = [0]; for (let i = 1; i <= ham.length; i++) { const a = ham[i - 1], c = ham[i % ham.length]; uz.push(uz[i - 1] + Math.hypot(c[0] - a[0], c[2] - a[2])); }
  const boy = uz[ham.length], n = Math.round(boy / ADIM), ds = boy / n;
  const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), TX = new Float32Array(n), TZ = new Float32Array(n), K = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++) { const s = i * ds; while (uz[j + 1] < s) j++; const f = (s - uz[j]) / (uz[j + 1] - uz[j]), a = ham[j], c = ham[(j + 1) % ham.length]; X[i] = kar(a[0], c[0], f); Y[i] = kar(a[1], c[1], f); Z[i] = kar(a[2], c[2], f); }
  const m = (i) => ((i % n) + n) % n;
  for (let i = 0; i < n; i++) { const dx = X[m(i + 1)] - X[m(i - 1)], dz = Z[m(i + 1)] - Z[m(i - 1)], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
  for (let i = 0; i < n; i++) K[i] = (TX[m(i - 2)] * TZ[m(i + 2)] - TZ[m(i - 2)] * TX[m(i + 2)]) / (4 * ds);
  for (let q = 0; q < 6; q++) { const c = K.slice(); for (let i = 0; i < n; i++) K[i] = (c[m(i - 2)] + c[m(i - 1)] + c[i] + c[m(i + 1)] + c[m(i + 2)]) / 5; }
  for (let i = 0; i < n; i++) B[i] = kis(K[i] * 3.2, -yatir, yatir); // viraj yatıklığı: dışı yukarıda
  return { n, ds, boy, gen, X, Y, Z, TX, TZ, K, B, m };
}

export function dunyaKur(sahne) {
  const g = gurultu(sahne.tohum), yol = yolKur(sahne.yol(g), sahne.gen, sahne.yatir), { n, X, Y, Z, TX, TZ, B, ds, m } = yol; sahne.hazirla?.(yol);
  // En yakın yol örneği: kaba ızgarada tam arama, ince hücrelerde komşudan başlayıp yürüyerek
  const KB = 129, kb = L / (KB - 1), kaba = new Int16Array(KB * KB);
  for (let j = 0; j < KB; j++) for (let i = 0; i < KB; i++) { const x = i * kb - L / 2, z = j * kb - L / 2; let e = 1e12, q = 0; for (let k = 0; k < n; k += 3) { const d = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (d < e) { e = d; q = k; } } kaba[j * KB + i] = q; }
  const sonuc = { i: 0, s: 0, yan: 0, y: 0, f: 0 };
  function yakin(x, z, o = sonuc) {
    const gi = kis(Math.floor((x + L / 2) / kb), 0, KB - 2), gj = kis(Math.floor((z + L / 2) / kb), 0, KB - 2);
    let en = 1e12, q = 0;
    for (let c = 0; c < 4; c++) { let k = kaba[(gj + (c >> 1)) * KB + gi + (c & 1)], d = (X[k] - x) ** 2 + (Z[k] - z) ** 2; for (let adim = 8; adim; adim >>= 1) for (;;) { const a = m(k + adim), b = m(k - adim), da = (X[a] - x) ** 2 + (Z[a] - z) ** 2, db = (X[b] - x) ** 2 + (Z[b] - z) ** 2; if (da < d && da <= db) { d = da; k = a; } else if (db < d) { d = db; k = b; } else break; } if (d < en) { en = d; q = k; } }
    let t = ((x - X[q]) * TX[q] + (z - Z[q]) * TZ[q]) / ds, a = q; if (t < 0) { a = m(q - 1); t += 1; } if (t > 1) t = 1; if (t < 0) t = 0;
    const b = m(a + 1), px = kar(X[a], X[b], t), pz = kar(Z[a], Z[b], t), tx = kar(TX[a], TX[b], t), tz = kar(TZ[a], TZ[b], t), tl = Math.hypot(tx, tz);
    const kap = (x - px) * -tz + (z - pz) * tx; o.i = a; o.f = t; o.s = (a + t) * ds; o.tx = tx / tl; o.tz = tz / tl;
    o.yan = Math.abs(o.yan = kap / tl) < Math.sqrt(en) * 0.7 ? Math.sign(kap) * Math.sqrt((x - px) ** 2 + (z - pz) ** 2) : kap / tl; // + = gidiş yönünün sağı
    o.y = kar(Y[a], Y[b], t); o.b = kar(B[a], B[b], t); return o;
  }
  // Yükseklik ızgarası
  const h = new Float32Array(N * N), yd = new Float32Array(N * N), yari = sahne.gen / 2, omuz = sahne.omuz ?? 1.2;
  for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q++) {
    const x = i * H - L / 2, z = j * H - L / 2, o = yakin(x, z), d = Math.abs(o.yan);
    yd[q] = o.yan; const taban = o.y - o.b * kis(o.yan, -yari - 2, yari + 2) - 0.1, dog = sahne.arazi(x, z, o, g), a = yari + omuz + H * 1.1, sev = sahne.sev(o, dog - o.y);
    h[q] = d < a ? taban : kar(taban - 0.12, dog, yum(a - 0.6, a + sev, d));
  }
  const yuk = (x, z) => { const u = kis((x + L / 2) / H, 0, N - 1.001), v = kis((z + L / 2) / H, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * N + i; return (h[q] * (1 - a) + h[q + 1] * a) * (1 - b) + (h[q + N] * (1 - a) + h[q + N + 1] * a) * b; };
  const normal = (x, z, o = [0, 1, 0]) => { const e = H, dx = yuk(x - e, z) - yuk(x + e, z), dz = yuk(x, z - e) - yuk(x, z + e), l = Math.hypot(dx, 2 * e, dz); o[0] = dx / l; o[1] = (2 * e) / l; o[2] = dz / l; return o; };
  // Fizik zemini: yolun üstünde pürüzsüz yol yüzeyi, dışında arazi; geçiş yumuşak. yuzey: 0 asfalt, 1 omuz, 2 doğa
  const zo = { h: 0, n: [0, 1, 0], yuzey: 0, yol: {} };
  function zemin(x, z, o = zo) {
    const y = yakin(x, z, o.yol), d = Math.abs(y.yan), dz = sahne.duz?.(y.s, y.yan) ?? 0, a = Math.max(yari + omuz, dz);
    if (d < a + 1) {
      const yh = y.y - y.b * y.yan, k = yum(a - 0.2, a + 1, d), e = kar(Y[y.i], Y[y.i], 0), eg = (Y[m(y.i + 1)] - e) / ds;
      let nx = -eg * y.tx + y.b * -y.tz, nz = -eg * y.tz + y.b * y.tx; o.h = k ? kar(yh, yuk(x, z), k) : yh; let ny = 1;
      if (k > 0) { const nn = normal(x, z); nx = kar(nx, nn[0], k); ny = kar(1, nn[1], k); nz = kar(nz, nn[2], k); }
      const l = Math.hypot(nx, ny, nz); o.n[0] = nx / l; o.n[1] = ny / l; o.n[2] = nz / l; o.yuzey = d < yari || d < dz ? 0 : d < a ? 1 : 2;
    } else { o.h = yuk(x, z); normal(x, z, o.n); o.yuzey = 2; }
    return o;
  }
  return { sahne, g, yol, h, yd, yuk, normal, yakin, zemin, yari, omuz };
}
