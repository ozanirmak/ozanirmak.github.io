// Ezilme alanı: arabanın hacmini saran kaba düğüm ağı. Engele giren düğüm yüzeye kadar itilir (kalıcı), direnç kuvveti arabayı yavaşlatır,
// kalan şekil değişimi komşulara yayılır. Çizim bu ağı 3B doku olarak okur. Three.js kullanmaz.
// Yöntem fikri: MIT lisanslı open-road (tek yönlü plastik yay + hacim alanı); buradaki kod ayrıca yazıldı.
import { kis, yum, kar } from './gurultu.js';
const ESN = 0.014; // kalıcı ezilmeden önceki esneme, metre
export class Alan {
  // yuz: araç uzayında yüzey noktaları (x,y,z...), o: { fa, ra, r, kabin: [arka z, ön z], bel, m }
  constructor(yuz, o) {
    const m0 = [9, 9, 9], m1 = [-9, -9, -9]; for (let i = 0; i < yuz.length; i++) { const e = i % 3, v = yuz[i]; if (v < m0[e]) m0[e] = v; if (v > m1[e]) m1[e] = v; }
    this.o = o; this.m0 = m0; this.m1 = m1; const N = (this.N = [0, 1, 2].map((e) => kis(Math.round((m1[e] - m0[e]) / [0.15, 0.15, 0.155][e]) + 1, [9, 8, 18][e], [15, 13, 38][e]))), h = (this.h = [0, 1, 2].map((e) => (m1[e] - m0[e]) / (N[e] - 1))), n = (this.n = N[0] * N[1] * N[2]);
    this.D = new Float32Array(3 * n); this.C = new Float32Array(3 * n); this.dolu = new Uint8Array(n); this.has = new Float32Array(n); this.w = new Float32Array(n); this.S = new Float32Array(3 * n); this.kilit = new Uint8Array(n); this.enb = new Float32Array(n);
    const ix = (i, j, k) => i + N[0] * (j + N[1] * k); this.ix = ix; const uz = new Float32Array(n).fill(9);
    for (let i = 0; i < yuz.length; i += 3) { const a = Math.round((yuz[i] - m0[0]) / h[0]), b = Math.round((yuz[i + 1] - m0[1]) / h[1]), c = Math.round((yuz[i + 2] - m0[2]) / h[2]), q = ix(a, b, c), cx = N[0] / 2 - 0.5, dis = -((Math.abs(yuz[i]) / (m1[0] || 1)) + Math.abs(yuz[i + 2] / (m1[2] || 1)) + yuz[i + 1] / m1[1] * 0.3); void cx; if (!this.dolu[q] || dis < uz[q]) { uz[q] = dis; this.C.set([yuz[i], yuz[i + 1], yuz[i + 2]], 3 * q); } this.dolu[q] = 1; }
    for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) { let a = 99, b = -1; for (let i = 0; i < N[0]; i++) if (this.dolu[ix(i, j, k)]) { a = Math.min(a, i); b = i; } for (let i = a; i <= b; i++) { const q = ix(i, j, k); if (!this.dolu[q]) { this.dolu[q] = 2; this.C.set([m0[0] + i * h[0], m0[1] + j * h[1], m0[2] + k * h[2]], 3 * q); } } }
    this.L = []; this.K = []; const ka = o.kabin, ol = o.m / 1400, W = m1[0];
    for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) { const q = ix(i, j, k); if (!this.dolu[q]) continue; this.L.push(q); const x = this.C[3 * q], y = this.C[3 * q + 1], z = this.C[3 * q + 2], dF = m1[2] - z, dR = z - m0[2], ust = y > o.bel, ic = z > ka[0] && z < ka[1], ds = W - Math.abs(x);
      let sz = dF < dR ? kar(46, 84, yum(0, 0.6, dF)) + 130 * yum(0.55, 0.85, dF) * (y < o.bel * 0.9 ? 1 : 0.2) : kar(44, 78, yum(0, 0.6, dR)) + 90 * yum(0.6, 0.9, dR); if (ic) sz = ust ? 80 : 340; else if (ust) sz *= 0.5;
      const sx = ust ? 24 : ic ? kar(62, 190, yum(0.12, 0.45, ds)) : kar(40, 120, yum(0.1, 0.5, ds)), sy = ust ? kar(26, 60, yum(m1[1], o.bel, y)) : 170;
      this.S[3 * q] = sx * 1e3 * ol * h[1] * h[2]; this.S[3 * q + 1] = sy * 1e3 * ol * h[0] * h[2]; this.S[3 * q + 2] = sz * 1e3 * ol * h[0] * h[1]; this.w[q] = ic && !ust ? 0.16 : ic ? 0.5 : kar(1, 0.35, yum(0.5, 1, Math.min(dF, dR))); }
    const s = [1, N[0], N[0] * N[1]]; for (const q of this.L) { const c = [q % N[0], ((q / N[0]) | 0) % N[1], (q / s[2]) | 0]; for (let e = 0; e < 3; e++) if (c[e] < N[e] - 1 && this.dolu[q + s[e]]) this.K.push(q, q + s[e], e); } this.K = new Int32Array(this.K); this.L = new Int32Array(this.L); this.sad = s;
    this.dis = new Int8Array(3 * n); for (const q of this.L) { const c = [q % N[0], ((q / N[0]) | 0) % N[1], (q / s[2]) | 0]; for (let e = 0; e < 2; e++) { const a = c[e] === N[e] - 1 || !this.dolu[q + s[e]], b = c[e] === 0 || !this.dolu[q - s[e]]; this.dis[3 * q + e] = a ? 1 : b ? -1 : 0; } }
    this.sifirla();
  }
  sifirla() { this.D.fill(0); this.has.fill(0); this.enb.fill(0); this.enerji = 0; this.surum = (this.surum || 0) + 1; this.kirli = false; this.enD = 0; this.say = 0; this.olay = { F: 0, kay: 0, p: [0, 0, 0], n: [0, 1, 0], v: 0 }; }
  // Bir küçük adım: en = [{ f(x,y,z,o) -> derinlik, o.n yön (dünya), hız }]. F ve M arabaya eklenir. Dönüş: toplam kuvvet
  temas(a, R, F, M, dt, en) {
    const { D, C, S, L, kilit, has } = this, cg = a.cg, [X, Y, Z] = R, p = a.p, v = a.v, w = a.a, o = (this._o ??= { n: [0, 0, 0], v: [0, 0, 0] }), ol = this.olay; let top = 0, ek = 0, nT = 0;
    for (let e = 0; e < en.length; e++) { const E = en[e]; let tepX = 0, tepZ = 0;
      for (let g = 0; g < L.length; g++) {
        const q = L[g], q3 = 3 * q, lx = C[q3] + D[q3] - cg[0], ly = C[q3 + 1] + D[q3 + 1] - cg[1], lz = C[q3 + 2] + D[q3 + 2] - cg[2], rx = X[0] * lx + Y[0] * ly + Z[0] * lz, ry = X[1] * lx + Y[1] * ly + Z[1] * lz, rz = X[2] * lx + Y[2] * ly + Z[2] * lz;
        const de = E.f(p[0] + rx, p[1] + ry, p[2] + rz, o); if (!(de > 0)) continue; const n = o.n; nT++;
        const nx = n[0] * X[0] + n[1] * X[1] + n[2] * X[2], ny = n[0] * Y[0] + n[1] * Y[1] + n[2] * Y[2], nz = n[0] * Z[0] + n[1] * Z[1] + n[2] * Z[2], ez = Math.hypot(D[q3], D[q3 + 1], D[q3 + 2]);
        const Fy = (Math.abs(nx) * S[q3] + Math.abs(ny) * S[q3 + 1] + Math.abs(nz) * S[q3 + 2]) * (1 + 1.6 * ez * ez + 1.2 * ez) * (E.sert ?? 1), ux = v[0] + w[1] * rz - w[2] * ry - (E.vx ?? 0), uy = v[1] + w[2] * rx - w[0] * rz, uz = v[2] + w[0] * ry - w[1] * rx - (E.vz ?? 0), un = ux * n[0] + uy * n[1] + uz * n[2];
        let f = Fy * Math.min(1, de / ESN); if (un > 0) f *= 0.1; const pl = Math.min(de - ESN, 0.12); if (pl > 0) { D[q3] += nx * pl; D[q3 + 1] += ny * pl; D[q3 + 2] += nz * pl; ek += Fy * pl; kilit[q] = 4; has[q] = Math.min(1.5, has[q] + pl * 5); this.kirli = true; }
        let tx = ux - un * n[0], ty = uy - un * n[1], tz = uz - un * n[2]; const tl = Math.hypot(tx, ty, tz), sf = tl > 0.02 ? Math.min((E.sur ?? 0.38) * f, (a.m * tl) / (dt * 60)) / tl : 0; if (tl > 2 && f > 60) has[q] = Math.min(1.2, has[q] + dt * 1.5);
        const gx = n[0] * f - tx * sf, gy = n[1] * f - ty * sf, gz = n[2] * f - tz * sf; F[0] += gx; F[1] += gy; F[2] += gz; M[0] += ry * gz - rz * gy; M[1] += rz * gx - rx * gz; M[2] += rx * gy - ry * gx; top += f; tepX -= gx; tepZ -= gz;
        if (f > ol.F) { ol.F = f; ol.p = [p[0] + rx, p[1] + ry, p[2] + rz]; ol.n = [n[0], n[1], n[2]]; ol.kay = tl; ol.v = -un; }
      }
      if (E.itme && (tepX || tepZ)) E.itme(tepX, tepZ, dt);
    }
    this.enerji += ek; this.nT = nT; if (this.kirli && ++this.say % 6 === 0) this.yay(3); return top;
  }
  // Komşu düğümler birbirine geçmez, kopmaz, fazla kaymaz: sac arkasındakini iter, yanındakini çeker
  yay(tur) {
    const { D, K, h, w, kilit, dis } = this, LO = 0.36, HI = 1.1, KY = 0.62;
    for (let t = 0; t < tur; t++) for (let g = 0; g < K.length; g += 3) {
      const i = K[g], j = K[g + 1], e = K[g + 2], i3 = 3 * i, j3 = 3 * j, he = h[e]; let wi = kilit[i] ? 0.02 : w[i], wj = kilit[j] ? 0.02 : w[j]; const tw = wi + wj; wi /= tw; wj /= tw;
      const dd = D[j3 + e] - D[i3 + e], l = he + dd; let c = 0; if (l < LO * he) c = LO * he - l; else if (l > HI * he) c = HI * he - l;
      if (c) { D[i3 + e] -= c * wi; D[j3 + e] += c * wj; if (c > 0 && e === 2) for (const q of [i, j]) { const s = 3 * q, wq = q === i ? wi : wj; if (dis[s]) D[s] += dis[s] * c * 0.16 * wq; if (dis[s + 1] > 0) D[s + 1] += c * 0.2 * wq; } }
      for (let b = 0; b < 3; b++) { if (b === e) continue; const u = D[j3 + b] - D[i3 + b], s = KY * he; if (u > s) { D[i3 + b] += (u - s) * wi; D[j3 + b] -= (u - s) * wj; } else if (u < -s) { D[i3 + b] += (u + s) * wi; D[j3 + b] -= (u + s) * wj; } }
    }
    for (const q of this.L) if (kilit[q]) kilit[q]--; this.surum++;
  }
  bitir() { if (this.kirli) { this.yay(6); this.kirli = false; let m = 0; for (const q of this.L) { const d = Math.hypot(this.D[3 * q], this.D[3 * q + 1], this.D[3 * q + 2]); if (d > m) m = d; } this.enD = m; } }
  // Bir noktadaki kayma (üç doğrusal)
  ornek(x, y, z, o = [0, 0, 0]) { const { N, h, m0, D, dolu } = this, g = [(x - m0[0]) / h[0], (y - m0[1]) / h[1], (z - m0[2]) / h[2]].map((v, e) => kis(v, 0, N[e] - 1.001)), b = g.map(Math.floor), f = g.map((v, e) => v - b[e]); let t = 0; o[0] = o[1] = o[2] = 0; for (let c = 0; c < 8; c++) { const q = this.ix(b[0] + (c & 1), b[1] + ((c >> 1) & 1), b[2] + (c >> 2)); if (!dolu[q]) continue; const k = (c & 1 ? f[0] : 1 - f[0]) * (c & 2 ? f[1] : 1 - f[1]) * (c & 4 ? f[2] : 1 - f[2]) + 1e-6; t += k; for (let e = 0; e < 3; e++) o[e] += k * D[3 * q + e]; } if (t) for (let e = 0; e < 3; e++) o[e] /= t; return o; }
  // Kutu içindeki en büyük kayma ve hasar
  kutuda(k, o = {}) { let d = 0, s = 0; const { D, C, has, L } = this; o.i = -1; for (let g = 0; g < L.length; g++) { const q = L[g], a = 3 * q; if (C[a] < k[0] || C[a] > k[3] || C[a + 1] < k[1] || C[a + 1] > k[4] || C[a + 2] < k[2] || C[a + 2] > k[5]) continue; const u = Math.hypot(D[a], D[a + 1], D[a + 2]); if (u > d) { d = u; o.i = q; } if (has[q] > s) s = has[q]; } o.d = d; o.h = s; return o; }
  // Doku verisi: rgb kayma, a buruşma. Dolu olmayan düğümler komşudan doldurulur
  veri(out, yarim) {
    const { n, N, D, dolu, h, has, sad } = this, T = (this._t ??= new Float32Array(4 * n)), var_ = (this._v ??= new Uint8Array(n)); T.fill(0); var_.fill(0); const s = sad;
    for (const q of this.L) { let e = 0; const c = [q % N[0], ((q / N[0]) | 0) % N[1], (q / s[2]) | 0]; for (let k = 0; k < 3; k++) for (const y of [-1, 1]) { const u = c[k] + y; if (u < 0 || u >= N[k]) continue; const j = q + y * s[k]; if (!dolu[j]) continue; e = Math.max(e, Math.hypot(D[3 * j] - D[3 * q], D[3 * j + 1] - D[3 * q + 1], D[3 * j + 2] - D[3 * q + 2]) / h[k]); } T[4 * q] = D[3 * q]; T[4 * q + 1] = D[3 * q + 1]; T[4 * q + 2] = D[3 * q + 2]; T[4 * q + 3] = Math.min(1.6, e * 1.1 + has[q] * 0.45); var_[q] = 1; }
    for (let t = 1; t <= 2; t++) for (let k = 0, q = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++, q++) { if (var_[q]) continue; let y = 0, a = 0, b = 0, c = 0, d = 0; const ek = (r) => { if (var_[r] && var_[r] <= t) { y++; a += T[4 * r]; b += T[4 * r + 1]; c += T[4 * r + 2]; d += T[4 * r + 3]; } }; if (i) ek(q - 1); if (i < N[0] - 1) ek(q + 1); if (j) ek(q - s[1]); if (j < N[1] - 1) ek(q + s[1]); if (k) ek(q - s[2]); if (k < N[2] - 1) ek(q + s[2]); if (y) { T[4 * q] = a / y; T[4 * q + 1] = b / y; T[4 * q + 2] = c / y; T[4 * q + 3] = d / y; var_[q] = t + 1; } }
    for (let i = 0; i < 4 * n; i++) out[i] = yarim(T[i]); return out;
  }
}
// Engel biçimleri: her biri dünya noktasının içeri girme derinliğini verir
export const engelF = {
  daire(e, cx, cz) { const kx = cx - e.x, kz = cz - e.z, kl = Math.hypot(kx, kz) || 1, ax = kx / kl, az = kz / kl, r = Math.max(e.r, 0.16), r2 = r * r; return (x, y, z, o) => { const ux = x - e.x, uz = z - e.z, u2 = ux * ux + uz * uz; if (u2 >= r2 || y > e.y + e.h) return 0; const ul = Math.sqrt(u2) || 1e-6; let nx = 0.16 * (ux / ul) + 0.84 * ax, nz = 0.16 * (uz / ul) + 0.84 * az; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl; const b = ux * nx + uz * nz; o.n[0] = nx; o.n[1] = 0; o.n[2] = nz; return -b + Math.sqrt(Math.max(0, b * b - u2 + r2)); }; },
  kutu(e, cx, cz) { const dx = cx - e.x, dz = cz - e.z, u = dx * e.c + dz * e.s, v = -dx * e.s + dz * e.c, su = Math.abs(u) - e.a > Math.abs(v) - e.b, s = Math.sign(su ? u : v) || 1, n = su ? [e.c * s, e.s * s] : [-e.s * s, e.c * s]; return (x, y, z, o) => { if (y > e.y + e.h || (e.y0 != null && y < e.y0)) return 0; const ax = x - e.x, az = z - e.z, p = ax * e.c + az * e.s, q = -ax * e.s + az * e.c; if (Math.abs(p) >= e.a || Math.abs(q) >= e.b) return 0; o.n[0] = n[0]; o.n[1] = 0; o.n[2] = n[1]; return su ? e.a - s * p : e.b - s * q; }; },
  duzlem(px, py, pz, n) { return (x, y, z, o) => { const d = (px - x) * n[0] + (py - y) * n[1] + (pz - z) * n[2]; if (d <= 0) return 0; o.n[0] = n[0]; o.n[1] = n[1]; o.n[2] = n[2]; return Math.min(d, 0.3); }; },
};
