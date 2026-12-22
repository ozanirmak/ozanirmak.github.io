// Araç fiziği: 6 serbestlik dereceli gövde, dört ayrı süspansiyon, birleşik kaymalı lastik, motor + vites + diferansiyel.
import { kis, yum, kar } from './gurultu.js'; import { engelF } from './alan.js';
const DT = 1 / 600, G = 9.81;
const YUZ = [{ mu: 1, yuv: 0.013 }, { mu: 0.86, yuv: 0.03 }, { mu: 0.58, yuv: 0.075 }, { mu: 0.5, yuv: 0.2 }]; // asfalt, omuz, doğa, kum/su
const rot = (q, x, y, z, o) => { const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o; };

export class Arac {
  constructor(bilgi, meta, dunya) {
    this.b = bilgi; this.d = dunya; const [w, h, l] = meta.size, t = meta.teker, m = bilgi.kg + 80;
    this.m = m; this.en = w; this.boy = l; this.yukseklik = h; const cgy = bilgi.cg ?? Math.min(0.56, 0.37 * h);
    const on = meta.onAks, ar = meta.arkaAks, cgz = ar + (on - ar) * bilgi.on; this.cg = [0, cgy, cgz]; // model kökeninden ağırlık merkezine
    this.dingil = on - ar; this.Ix = (m * ((0.9 * h) ** 2 + (0.8 * w) ** 2)) / 12; this.Iy = (m * ((0.92 * l) ** 2 + w * w)) / 12; this.Iz = 0; this.Ip = (m * ((0.9 * h) ** 2 + (0.92 * l) ** 2)) / 12;
    const sert = kis((bilgi.mu - 0.7) * 2.2, 0.1, 0.9), f = kar(1.25, 1.75, sert) * TAU, zeta = kar(0.32, 0.42, sert);
    this.T = ['on_sol', 'on_sag', 'arka_sol', 'arka_sag'].map((k, i) => {
      const e = t[k.endsWith('sol') ? k.replace('sol', 'sag') : k.replace('sag', 'sol')], sg = Math.sign(t[k].m[0]), q = { m: [(sg * (Math.abs(t[k].m[0]) + Math.abs(e.m[0]))) / 2, (t[k].m[1] + e.m[1]) / 2, (t[k].m[2] + e.m[2]) / 2], r: (t[k].r + e.r) / 2, g: t[k].g }, onMu = i < 2, yuk = (m * (onMu ? bilgi.on : 1 - bilgi.on)) / 2, K = yuk * f * f * (onMu ? 1 : 1.12);
      return { ad: k, on: onMu, sol: i % 2 === 0, x: q.m[0], y: q.m[1] - cgy, z: q.m[2] - cgz, r: q.r, g: q.g, F0: yuk * G, K, C: 2 * zeta * Math.sqrt(K * yuk), I: 0.75 * (12 + 60 * q.r) * q.r * q.r, w: 0, sik: 0, son: 0, aci: 0, don: 0, Fz: 0, kx: 0, ky: 0, kay: 0, temas: false, yuzey: 0, nk: [0, 0, 0], ax: 0, ay: 0 };
    });
    this.arb = [0.55, 0.3].map((k, i) => k * this.T[2 * i].K * (bilgi.cek === 'on' ? [0.75, 1.5][i] : [1.25, 0.6][i]));
    // Şanzıman: son vites azami hızda azami güç devrine denk gelir
    const r = this.T[2].r, vm = bilgi.hiz / 3.6, son = ((bilgi.dev * 0.93) / 60) * TAU / (vm / r), elk = bilgi.sil === 1, nv = elk ? 1 : bilgi.dev > 6900 || bilgi.mu > 0.97 ? 5 : bilgi.kg > 1900 ? 3 : bilgi.hiz < 180 ? 4 : 5, ilk = son * (elk ? 1 : nv === 3 ? 2.9 : nv === 4 ? 3.9 : 3.9);
    this.vites = Array.from({ length: nv }, (_, i) => ilk * Math.pow(son / ilk, Math.pow(i / Math.max(1, nv - 1), 0.86))); this.geri = ilk * 0.95;
    const pw = bilgi.bg * 735.5; this.rolanti = 850; this.cd = Math.max(0.25, (pw * 0.86) / vm ** 3 - (0.013 * m * G) / vm ** 2);
    this.fren = m * G * 1.25; this.tork = elk ? (n) => (n > bilgi.dev ? 0 : bilgi.nm * Math.min(1, (bilgi.bg * 7127) / (bilgi.nm * Math.max(1, n)))) : this.egri(); // elektrikli: önce sabit tork, sonra sabit güç
    this.kilit = 0.6; this.sifirla(0);
  }
  egri() { const { nm, bg, dev } = this.b, pd = dev * 0.88, tp = (bg * 735.5) / ((pd / 60) * TAU); return (n) => { const x = n / dev; const d = x < 0.5 ? kar(0.62, 1, yum(0.08, 0.5, x)) * nm : x < 0.88 ? kar(nm, Math.min(tp, nm * 1.1), yum(0.5, 0.88, x)) : Math.min(tp, nm * 1.1) * (1 - 1.6 * (x - 0.88)); return n > dev * 1.02 ? 0 : d; }; }
  sifirla(s, yan = null) { // yola koy
    const { yol, yari } = this.d, i = yol.m(Math.round(s / yol.ds)), sy = yan ?? yari * 0.5, tx = yol.TX[i], tz = yol.TZ[i], x = yol.X[i] - tz * sy, z = yol.Z[i] + tx * sy, y = yol.Y[i];
    const yaw = Math.atan2(tx, tz); this.q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; this.p = [x, y + this.cg[1] + 0.05, z]; const o = rot(this.q, 0, 0, this.cg[2], []); this.p[0] += o[0]; this.p[2] += o[2];
    this.v = [0, 0, 0]; this.a = [0, 0, 0]; this.vit = 1; this.vz = 0; this.n = this.rolanti; this.gaz = this.frn = this.eld = this.dir = 0; this.birik = 0; this.hiz = 0; this.carp = 0; this.ivme = [0, 0]; this.ters = 0; this.kesik = 0; for (const t of this.T) { t.w = 0; t.sik = 0; t.kay = 0; t.ax = t.ay = 0; } this.on = { p: [...this.p], q: [...this.q] };
  }
  // giriş: { gaz 0-1, fren 0-1, dir -1..1 (sağ +), el 0-1, analog }
  adim(dt, g) {
    this.birik += Math.min(dt, 0.1); this.carp *= Math.exp(-dt * 6); let k = 0;
    while (this.birik >= DT) { this.on.p = [...this.p]; this.on.q = [...this.q]; this.kucuk(g); this.birik -= DT; if (++k > 70) { this.birik = 0; break; } }
    this.ara = this.birik / DT;
  }
  kucuk(gi) {
    const { p, q, v, a, m, b, d } = this, dt = DT, R = this._R ??= [[], [], []]; rot(q, 1, 0, 0, R[0]); rot(q, 0, 1, 0, R[1]); rot(q, 0, 0, 1, R[2]);
    const [X, Y, Z] = R, vx = v[0] * Z[0] + v[1] * Z[1] + v[2] * Z[2], vy = v[0] * X[0] + v[1] * X[1] + v[2] * X[2]; this.hiz = vx; this.yanHiz = vy;
    const F = [0, -m * G, 0], M = [0, 0, 0], hizl = Math.hypot(v[0], v[1], v[2]);
    // Sürücü: pedallar ve direksiyon ani sıçramaz. Geri: dururken frene basılı tutmak
    let gaz = gi.gaz, fren = gi.fren; if (this.vit > 0 && fren > 0.3 && gaz < 0.1 && vx < 0.6) { this.ters += dt; if (this.ters > 0.25) this.vit = -1; } else if (this.vit < 0 && gaz > 0.1 && vx > -0.8) { this.vit = 1; this.ters = 0; } else if (this.vit > 0) this.ters = 0;
    if (this.vit < 0) { const t = gaz; gaz = fren; fren = t; }
    const ha = gi.analog ? 14 : 6; this.gaz += kis(gaz - this.gaz, -ha * 1.6 * dt, ha * dt * (gi.analog ? 1 : 0.7)); this.frn += kis(fren - this.frn, -10 * dt, 7 * dt); this.eld = gi.el;
    // Direksiyon: komut ön tekerin kayma açısını hedefler, arka kayınca kendiliğinden karşı verir
    const T = this.T, dmax = 0.58, us = Math.max(vx, 0), kayAci = vx > 3 ? Math.atan2(vy, vx) : 0;
    const tut = b.mu * YUZ[T[0].yuzey].mu, lim = Math.min(dmax, 0.105 + (this.dingil * tut * G * 0.92) / Math.max(12, us * us)), kars = kis(-kayAci * 0.8 + a[1] * 0.06, -0.45, 0.45) * yum(4, 9, vx) * yum(0.03, 0.12, Math.abs(kayAci));
    const hedef = kis(gi.dir * lim + kars, -dmax, dmax), hd = (gi.analog ? 3.2 : gi.dir === 0 ? 2.2 : 1.35) * (1 + 1.2 * Math.abs(kars) * 4) * kar(1, 0.62, yum(10, 45, us)); this.dir += kis(hedef - this.dir, -hd * dt, hd * dt);
    // Motor ve şanzıman
    const oran = this.vit < 0 ? -this.geri : this.vites[this.vit - 1], sur = b.cek === 'on' ? [0, 1] : b.cek === 'arka' ? [2, 3] : [0, 1, 2, 3]; let wo = 0; for (const i of sur) wo += T[i].w / sur.length;
    const nt = (Math.abs(wo * oran) * 60) / TAU, isI = (b.nm / 1000) * 0.55 + 0.09, kalk = this.rolanti + (b.dev * 0.42 - this.rolanti) * this.gaz; let debr = 1;
    if (this.vz > 0) { this.vz -= dt; debr = 0; } const kes = this.n > b.dev ? (this.kesik = 0.045) : (this.kesik -= dt); let kp = 0; for (const i of sur) kp = Math.max(kp, T[i].kx * Math.sign(oran)); this.cd2 = kar(this.cd2 ?? 1, 1 - 0.85 * yum(0.11, 0.3, kp), Math.min(1, dt * 30)); const te = kes > 0 ? 0 : this.gaz * (gi.el ? 1 : this.cd2) * (this.guc ?? 1); this.yukGaz = te;
    const surt = (12 + b.nm * 0.09 * (this.n / b.dev) * 2.2) , tm = this.tork(this.n) * te - surt * (1 - te) * (this.n > this.rolanti ? 1 : 0); let ta = 0;
    if (debr) { const kay = this.n - nt, hedN = Math.max(kalk, this.rolanti); if (nt < hedN && Math.abs(vx) < 14 && this.gaz > 0.02) { const kap = b.nm * 1.35 * yum(this.rolanti - 100, hedN + 250, this.n); ta = kis(kay * 0.6, -kap, kap); } else if (nt < this.rolanti * 0.9) ta = 0; else ta = kis(tm + (kay * TAU / 60) * isI * 40, -b.nm * 1.6, b.nm * 1.9); }
    this.n += (((tm - ta) / isI) * dt * 60) / TAU; if (this.n < this.rolanti) this.n += (this.rolanti - this.n) * Math.min(1, dt * 14); if (!debr) this.n += ((nt || this.rolanti) - this.n) * dt * 9;
    // Otomatik vites
    if (this.vit > 0 && this.vz <= 0) { const u = kar(b.dev * 0.5, b.dev * 0.965, yum(0.15, 0.95, this.gaz)), al = this.vit < this.vites.length ? 1 : 0, ks = Math.max(Math.abs(T[2].kx), Math.abs(T[0].kx)); if (al && nt > u && ks < 0.3) { this.vit++; this.vz = 0.24; } else if (this.vit > 1) { const on2 = (nt * this.vites[this.vit - 2]) / oran, as = kar(b.dev * 0.2, b.dev * 0.52, yum(0.3, 1, this.gaz)); if (nt < as && on2 < b.dev * 0.88) { this.vit--; this.vz = 0.2; } } }
    const tt = ta * oran * 0.9, sab = d.zemin;
    // Süspansiyon
    const px = this._px ??= [[], [], [], []], pv = [];
    for (let i = 0; i < 4; i++) {
      const t = T[i], o = px[i]; rot(q, t.x, t.y, t.z, o); const wx = p[0] + o[0], wy = p[1] + o[1], wz = p[2] + o[2], ze = sab(wx, wz, t.ze ??= { h: 0, n: [0, 1, 0], yuzey: 0, yol: {} });
      let zh = ze.h; if (ze.yuzey === 0) zh += 0.0035 * Math.sin(wx * 1.9 + wz * 2.3) * Math.sin(wz * 1.1 - wx * 0.7); else zh += (ze.yuzey === 1 ? 0.004 : 0.012) * Math.sin(wx * 0.9 + 0.5 * wz) * Math.sin(wz * 1.1 - 0.4 * wx); // yol dışı yumuşak dalga: gövdeyi titretmez
      t.yuzey = d.sahne.deniz && zh < 1.2 ? 3 : ze.yuzey; t.su = d.sahne.deniz ? Math.max(0, -zh) : 0; const s = t.r - (wy - zh) / Math.max(0.3, Y[1]); const onceki = t.sik; t.sik = kis(s, -0.14, 0.2); t.temas = s > -0.09 && Y[1] > 0.2 && !t.yok; pv.push([(t.sik - onceki) / dt, ze]);
    }
    for (let i = 0; i < 4; i++) { const t = T[i], e = T[i ^ 1], [h, ze] = pv[i]; let f = 0; if (t.temas) { f = t.F0 + t.K * t.sik + t.C * kis(h, -2.5, 2.5) * (h > 0 ? 0.85 : 1.15) + this.arb[t.on ? 0 : 1] * (t.sik - e.sik) + (t.sik > 0.07 ? (t.sik - 0.07) * t.K * 7 : 0); if (t.sik < -0.05) f *= kis((t.sik + 0.09) / 0.04); f = kis(f, 0, t.F0 * 6); } t.Fz = f; t.nk = ze.n; }
    // Lastikler
    for (let i = 0; i < 4; i++) {
      const t = T[i], o = px[i], n = t.nk; let dl = t.on ? this.dir : 0; if (t.on && Math.abs(dl) > 0.01) { const Rr = this.dingil / Math.tan(Math.abs(dl)), ic = (dl > 0) !== t.sol; dl = Math.sign(dl) * Math.atan(this.dingil / (Rr + (ic ? -1 : 1) * Math.abs(t.x))); } if (t.toe) dl -= t.toe; t.aci = dl;
      const c = Math.cos(dl), s = Math.sin(dl); // sağa + : -X yönü sağ
      let fx = Z[0] * c - X[0] * s, fy = Z[1] * c - X[1] * s, fz = Z[2] * c - X[2] * s, k = fx * n[0] + fy * n[1] + fz * n[2]; fx -= k * n[0]; fy -= k * n[1]; fz -= k * n[2]; k = 1 / Math.hypot(fx, fy, fz); fx *= k; fy *= k; fz *= k;
      const lx = n[1] * fz - n[2] * fy, ly = n[2] * fx - n[0] * fz, lz = n[0] * fy - n[1] * fx; // sol +
      const ox = o[0] - n[0] * (t.r - t.sik), oy = o[1] - n[1] * (t.r - t.sik), oz = o[2] - n[2] * (t.r - t.sik), ux = v[0] + a[1] * oz - a[2] * oy, uy = v[1] + a[2] * ox - a[0] * oz, uz = v[2] + a[0] * oy - a[1] * ox;
      const vl = ux * fx + uy * fy + uz * fz, vs = ux * lx + uy * ly + uz * lz, yz = YUZ[t.yuzey]; let Fx = 0, Fy = 0;
      let bt = this.frn * this.fren * (t.on ? 0.62 : 0.38) * 0.5 * t.r; if (this.frn > 0 && Math.abs(vl) > 3 && t.kx < -0.13) bt *= 0.25; if (t.surt) bt = Math.max(bt, t.surt * this.fren * 0.12 * t.r); if (!t.on && this.eld) bt = Math.max(bt, this.eld * this.fren * 0.5 * t.r);
      let mt = sur.includes(i) ? tt / sur.length : 0; if (sur.includes(i)) { const e = T[i ^ 1]; mt += kis((e.w - t.w) * 60, -1, 1) * Math.abs(tt) * 0.12 + kis((e.w - t.w) * 25, -90, 90); }
      if (t.Fz > 0) {
        const pay = m * (t.Fz / (m * G)), ref = Math.max(Math.abs(vl), 2.2), kx = (t.w * t.r - vl) / ref, ky = -vs / ref; const rl = kis((Math.abs(vl) + 1.5) * dt / 0.22, 0, 1); t.ax += (kx - t.ax) * Math.min(1, rl * 2); t.ay += (ky - t.ay) * rl; t.kx = kx;
        const pk = 0.1, py = kar(0.15, 0.115, yum(0.8, 1.05, b.mu)) * (t.yuzey > 1 ? 1.8 : 1), nx = t.ax / (pk * (t.yuzey > 1 ? 1.8 : 1)), ny = t.ay / py, S = Math.hypot(nx, ny) + 1e-6, mu = b.mu * yz.mu * (1 - 0.09 * (t.Fz / t.F0 - 1)) * (t.on ? 0.99 : 1.03);
        const eg = S < 1 ? S * (2.1 - S * (1.6 - 0.5 * S)) : 1 - (t.yuzey > 1 ? 0.03 : 0.17) * yum(1, 5.5, S), D = mu * t.Fz * eg; Fx = (D * nx) / S; Fy = (D * ny) / S;
        const Fymax = (Math.abs(vs) * pay) / dt * 0.25; if (Math.abs(vl) < 2) Fy = kis(Fy, -Fymax, Fymax);
        t.kay = Math.max(0, S - 1) * yum(1, 4, Math.hypot(vl, vs) + Math.abs(t.w * t.r - vl)); Fx -= Math.sign(vl) * Math.min(1, Math.abs(vl)) * yz.yuv * t.Fz + t.su * 900 * vl; Fy -= t.su * 900 * vs;
        const Fr = Fx + 0; F[0] += n[0] * t.Fz + fx * Fr + lx * Fy; F[1] += n[1] * t.Fz + fy * Fr + ly * Fy; F[2] += n[2] * t.Fz + fz * Fr + lz * Fy;
        const gx = n[0] * t.Fz + fx * Fr + lx * Fy, gy = n[1] * t.Fz + fy * Fr + ly * Fy, gz = n[2] * t.Fz + fz * Fr + lz * Fy; M[0] += oy * gz - oz * gy; M[1] += oz * gx - ox * gz; M[2] += ox * gy - oy * gx;
      } else { t.kay = 0; t.kx = 0; t.ax = t.ay = 0; }
      // Teker dönüşü: yer kuvveti ve tahrik, ardından fren (sıfırı geçirmez). Aşırı düzeltme sınırlı
      const J = t.I + (sur.includes(i) && debr && ta ? isI * oran * oran * 0.5 : 0); let dw = ((mt - Fx * t.r) / J) * dt; const es = vl / t.r - t.w; if (t.Fz > 0 && mt === 0 && bt < 1) { if (Math.abs(dw) > Math.abs(es) && dw * es > 0) dw = es; } t.w += dw; const fr = (bt / J) * dt; t.w = Math.abs(t.w) <= fr ? 0 : t.w - Math.sign(t.w) * fr; t.don += t.w * dt;
    }
    // Hava, gövde teması, engeller
    const su = -this.cd * hizl; F[0] += su * v[0]; F[1] += su * v[1]; F[2] += su * v[2];
    if (hizl < 0.35 && this.gaz < 0.03 && Y[1] > 0.7 && (this.frn > 0.05 || this.eld || Math.abs(vx) < 0.12)) { const e = Math.exp(-dt * 25); v[0] *= e; v[2] *= e; a[1] *= e; } // durunca yokuşta kaymasın
    if (this.hs) this.hasarTemas(R, F, M, dt); else this.kose();
    this.ivme[0] += ((F[0] * Z[0] + F[1] * Z[1] + F[2] * Z[2]) / m - this.ivme[0] + G * Z[1]) * dt * 12; this.ivme[1] += ((F[0] * X[0] + F[1] * X[1] + F[2] * X[2]) / m + G * X[1] - this.ivme[1]) * dt * 12;
    for (let i = 0; i < 3; i++) { v[i] += (F[i] / m) * dt; p[i] += v[i] * dt; }
    const lx = M[0] * X[0] + M[1] * X[1] + M[2] * X[2], ly = M[0] * Y[0] + M[1] * Y[1] + M[2] * Y[2], lz = M[0] * Z[0] + M[1] * Z[1] + M[2] * Z[2], ax = lx / this.Ip, ay = ly / this.Iy, az = lz / this.Ix;
    for (let i = 0; i < 3; i++) a[i] = (a[i] + (X[i] * ax + Y[i] * ay + Z[i] * az) * dt) * (1 - 0.04 * dt);
    const [qx, qy, qz, qw] = q, hx = a[0] * dt * 0.5, hy = a[1] * dt * 0.5, hz = a[2] * dt * 0.5; q[0] += hx * qw + hy * qz - hz * qy; q[1] += hy * qw + hz * qx - hx * qz; q[2] += hz * qw + hx * qy - hy * qx; q[3] -= hx * qx + hy * qy + hz * qz; const ql = 1 / Math.hypot(...q); for (let i = 0; i < 4; i++) q[i] *= ql;
    if (!this.hs) this.engel(R);
  }
  // Hasar açıkken: gövde düğümleri engellere ve yere gerçek kuvvetle dayanır, ezilir
  hasarTemas(R, F, M, dt) {
    const { p, d, hs } = this, Y = R[1], Z = R[2], en = (this._en ??= []); en.length = 0; d.engeller?.her?.(dt); const cx = p[0] - Z[0] * this.cg[2], cz = p[2] - Z[2] * this.cg[2], rr = Math.hypot(this.boy, this.en, this.yukseklik) / 2 + 0.1;
    const ekle = (e) => { if (p[1] - 1.4 * this.yukseklik > e.y + e.h + rr) return; const dx = e.x - cx, dz = e.z - cz; if (e.r) { if (Math.hypot(dx, dz) < rr + e.r) en.push({ f: engelF.daire(e, cx, cz), sur: 0.4 }); } else { const u = Math.abs(dx * e.c + dz * e.s) - e.a, v = Math.abs(-dx * e.s + dz * e.c) - e.b; if (u < rr && v < rr) en.push({ f: engelF.kutu(e, cx, cz), sur: e.sur ?? 0.35, vx: e.vx, vz: e.vz, itme: e.itme, sert: e.sert }); } };
    d.engeller?.sorgu(cx, cz, ekle); for (const e of d.engeller?.ek ?? []) ekle(e);
    const kr = d.korkuluk; if (kr) { const y = d.yakin(cx, cz, (this._y ??= {})); for (const s of [1, -1]) { const u = kr(y.i, s), g = s * y.yan; if (!u || g < u - rr || g > u + 1.2 || p[1] - y.y > 1.6) continue; const nx = s * y.tz, nz = -s * y.tx, bx = cx - nx * (u - g), bz = cz - nz * (u - g), ty = y.y + 0.95; en.push({ sert: 0.8, sur: 0.22, f: (x, yy, z, o) => { if (yy > ty) return 0; const q = (bx - x) * nx + (bz - z) * nz; if (q <= 0 || q > 1.1) return 0; o.n[0] = nx; o.n[1] = 0; o.n[2] = nz; return q; } }); } }
    if (Y[1] < 0.6 || this.dusus) { const z = d.zemin(cx, cz, (this._zy ??= { n: [0, 1, 0], yol: {} })); if (p[1] - z.h < rr) en.push({ f: engelF.duzlem(cx, z.h, cz, z.n), sur: 0.5 }); } else this.kose();
    this.kuvvet = en.length ? hs.temas(this, R, F, M, dt, en) : 0; const g = this.kuvvet / this.m / G; if (g > 0.5) { this.gOrt = (this.gOrt ?? 0) + (g - (this.gOrt ?? 0)) * Math.min(1, dt / 0.006); if (this.gOrt > (this.gEn ?? 0)) this.gEn = this.gOrt; const s = g * 0.12; if (s > this.carp) this.carp = Math.min(12, s); } else this.gOrt = 0;
  }
  darbe(o, n, hiz, sek, sur) { // noktaya çarpma itmesi
    const { v, a, m } = this, vx = v[0] + a[1] * o[2] - a[2] * o[1], vy = v[1] + a[2] * o[0] - a[0] * o[2], vz = v[2] + a[0] * o[1] - a[1] * o[0], vn = vx * n[0] + vy * n[1] + vz * n[2]; if (vn >= 0) return 0;
    const I = (this.Iy + this.Ip) / 2, c = [o[1] * n[2] - o[2] * n[1], o[2] * n[0] - o[0] * n[2], o[0] * n[1] - o[1] * n[0]], k = 1 / m + (c[0] ** 2 + c[1] ** 2 + c[2] ** 2) / I, j = (-(1 + sek) * vn) / k; let tx = vx - vn * n[0], ty = vy - vn * n[1], tz = vz - vn * n[2]; const tl = Math.hypot(tx, ty, tz), jt = tl > 0.01 ? Math.min(sur * j, (tl * 0.4) / k) / tl : 0; tx *= -jt; ty *= -jt; tz *= -jt;
    const P = [n[0] * j + tx, n[1] * j + ty, n[2] * j + tz]; for (let i = 0; i < 3; i++) v[i] += P[i] / m; a[0] += (o[1] * P[2] - o[2] * P[1]) / I; a[1] += (o[2] * P[0] - o[0] * P[2]) / I; a[2] += (o[0] * P[1] - o[1] * P[0]) / I; const s = -vn; if (s > 0.8 && s > hiz) { this.carp = Math.max(this.carp, s); this.carpNo = (this.carpNo || 0) + (s > 1.5 ? 1 : 0); } return s;
  }
  kose() { const { q, p, d } = this, w = this.en * 0.46, l = this.boy * 0.48, y0 = -this.cg[1] + 0.2, y1 = this.yukseklik - this.cg[1] - 0.04, o = []; for (let i = 0; i < 8; i++) { rot(q, i & 1 ? w : -w, i & 2 ? y1 : y0, (i & 4 ? l : -l) * (i & 2 ? 0.45 : 1) - this.cg[2], o); const x = p[0] + o[0], z = p[2] + o[2], ze = d.zemin(x, z, this._ze ??= { n: [0, 1, 0], yol: {} }), de = ze.h - (p[1] + o[1]); if (de > 0) { this.darbe(o, ze.n, 3, 0.1, 0.45); p[1] += Math.min(de, 0.02) * 0.4; } } }
  // Engeller: korkuluk çizgisi (yol kenarı), daireler (ağaç, kaya), dönük kutular (ev, duvar)
  engel() {
    const { p, q, d } = this, E = d.engeller, kr = d.korkuluk; if (!E && !kr) return; const w = this.en / 2, l = this.boy / 2, o = [];
    if (kr) for (let i = 0; i < 6; i++) { rot(q, i & 1 ? w : -w, 0.05, [l, 0, -l][i >> 1] - this.cg[2], o); const x = p[0] + o[0], z = p[2] + o[2], y = d.yakin(x, z, this._y ??= {}); for (const s of [1, -1]) { const u = kr(y.i, s); if (!u) continue; const g = s * y.yan - u; if (g > 0 && g < 1.1 && p[1] - y.y < 1.3) { const n = [s * y.tz, 0, -s * y.tx]; this.darbe(o, n, 0, 0.12, 0.25); p[0] += n[0] * g * 0.5; p[2] += n[2] * g * 0.5; } } }
    if (E) { const f = rot(q, 0, 0, 1, []), fl = Math.hypot(f[0], f[2]) || 1, fx = f[0] / fl, fz = f[2] / fl, cx = p[0] - fx * this.cg[2], cz = p[2] - fz * this.cg[2];
      E.sorgu(cx, cz, (e) => {
        if (e.r) { const dx = e.x - cx, dz = e.z - cz, a = kis(dx * fx + dz * fz, -l, l), b = kis(dx * fz - dz * fx, -w, w), qx = cx + a * fx + b * fz, qz = cz + a * fz - b * fx, ux = qx - e.x, uz = qz - e.z, m = Math.hypot(ux, uz); if (m < e.r && p[1] < e.y + e.h && m > 1e-4) { const n = [ux / m, 0, uz / m]; this.darbe([qx - p[0], 0, qz - p[2]], n, 0, 0.1, 0.3); p[0] += n[0] * (e.r - m); p[2] += n[2] * (e.r - m); } }
        else for (let i = 0; i < 8; i++) { const a = [l, l, -l, -l, 0, 0, l, -l][i], b = [w, -w, w, -w, w, -w, 0, 0][i], qx = cx + a * fx + b * fz, qz = cz + a * fz - b * fx, dx = qx - e.x, dz = qz - e.z, u = dx * e.c + dz * e.s, v = -dx * e.s + dz * e.c, gu = e.a - Math.abs(u), gv = e.b - Math.abs(v); if (gu > 0 && gv > 0 && p[1] < e.y + e.h) { const su = gu < gv, s = Math.sign(su ? u : v), n = su ? [e.c * s, 0, e.s * s] : [-e.s * s, 0, e.c * s], g = Math.min(su ? gu : gv, 0.4); this.darbe([qx - p[0], 0, qz - p[2]], n, 0, 0.12, 0.3); p[0] += n[0] * g; p[2] += n[2] * g; } }
      }); }
  }
}
const TAU = Math.PI * 2;
// Engel ızgarası
export function engelKur() { const K = 12, g = new Map(), hepsi = []; return { hepsi, ek: [], ekle(e) { hepsi.push(e); const r = (e.r ?? Math.hypot(e.a, e.b)) + 3.2; for (let i = Math.floor((e.x - r) / K); i <= Math.floor((e.x + r) / K); i++) for (let j = Math.floor((e.z - r) / K); j <= Math.floor((e.z + r) / K); j++) { const k = i * 4096 + j; (g.get(k) ?? g.set(k, []).get(k)).push(e); } }, sorgu(x, z, f) { for (const e of g.get(Math.floor(x / K) * 4096 + Math.floor(z / K)) ?? []) f(e); } }; }
