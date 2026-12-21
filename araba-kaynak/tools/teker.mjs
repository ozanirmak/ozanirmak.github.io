export function components(groups, byNormal) {
  const comps = [];
  for (const g of groups.values()) {
    const n = g.P.length / 3, id = new Map(), rep = new Int32Array(n), par = [];
    for (let i = 0; i < n; i++) { const k = Math.round(g.P[3 * i] * 4000) + ',' + Math.round(g.P[3 * i + 1] * 4000) + ',' + Math.round(g.P[3 * i + 2] * 4000) + (byNormal ? ',' + [0, 1, 2].map((a) => Math.round(g.N[3 * i + a] * 20)) : ''); let r = id.get(k); if (r === undefined) { r = par.length; par.push(r); id.set(k, r); } rep[i] = r; }
    const find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
    for (let f = 0; f < g.I.length; f += 3) { const a = find(rep[g.I[f]]), b = find(rep[g.I[f + 1]]); if (a !== b) par[b] = a; const c = find(rep[g.I[f + 2]]), d = find(a); if (c !== d) par[c] = d; }
    const by = new Map();
    for (let f = 0; f < g.I.length; f += 3) {
      const r = find(rep[g.I[f]]); let c = by.get(r); if (!c) { c = { g, F: [], lo: [9, 9, 9], hi: [-9, -9, -9] }; by.set(r, c); comps.push(c); }
      c.F.push(f); for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) { const x = g.P[3 * g.I[f + k] + a]; if (x < c.lo[a]) c.lo[a] = x; if (x > c.hi[a]) c.hi[a] = x; }
    }
  }
  for (const c of comps) { c.s = [0, 1, 2].map((a) => c.hi[a] - c.lo[a]); c.m = [0, 1, 2].map((a) => (c.hi[a] + c.lo[a]) / 2); }
  return comps;
}
const ends = (c, th) => { const s = Math.sin(th), k = Math.cos(th); let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const f of c.F) for (let q = 0; q < 3; q++) { const i = 3 * c.g.I[f + q], x = c.g.P[i] - c.m[0], z = c.g.P[i + 2] - c.m[2], X = k * x - s * z, Z = s * x + k * z; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z; } return [x1 - x0, z1 - z0]; };
// Kırılmış ön tekerlekleri düz konuma çevirir; sürüş sahnesi direksiyonu kendi verir
export function straighten(groups, size) {
  const comps = components(groups), slots = {};
  for (const c of comps) {
    const [dx, dy] = c.s; if (dy < size.y * 0.27 || dy > size.y * 0.72 || c.lo[1] > 0.1 * dy || dx > 0.9 || Math.abs(c.m[0]) < size.x * 0.22) continue;
    let best = 9, th = 0; for (let d = -45; d <= 45; d += 0.5) { const w = ends(c, d * Math.PI / 180)[0]; if (w < best) { best = w; th = d * Math.PI / 180; } }
    const [w, l] = ends(c, th); if (Math.abs(th) < 0.07 || w > 0.5 || w > dx * 0.92 || Math.abs(l - dy) > 0.09 * dy) continue;
    const k = Math.sign(c.m[0]) + ',' + Math.sign(c.m[2]); if (!slots[k] || slots[k].dy < dy) slots[k] = { c, th, dy, w };
  }
  let n = 0;
  for (const { c: t, th, dy, w } of Object.values(slots)) {
    const s = Math.sin(th), k = Math.cos(th), r = dy / 2 + 0.02;
    for (const c of comps) {
      let ok = true; for (const f of c.F) { for (let q = 0; q < 3 && ok; q++) { const i = 3 * c.g.I[f + q], x = c.g.P[i] - t.m[0], y = c.g.P[i + 1] - t.m[1], z = c.g.P[i + 2] - t.m[2]; if (Math.abs(k * x - s * z) > w / 2 + 0.05 || Math.hypot(y, s * x + k * z) > r) ok = false; } if (!ok) break; }
      if (!ok) continue; n++; const V = new Set(); for (const f of c.F) for (let q = 0; q < 3; q++) V.add(c.g.I[f + q]);
      for (const v of V) { const i = 3 * v, x = c.g.P[i] - t.m[0], z = c.g.P[i + 2] - t.m[2], a = c.g.N[i], b = c.g.N[i + 2]; c.g.P[i] = t.m[0] + k * x - s * z; c.g.P[i + 2] = t.m[2] + s * x + k * z; c.g.N[i] = k * a - s * b; c.g.N[i + 2] = s * a + k * b; }
    }
  }
  return { n, deg: Object.values(slots).map((s) => (s.th * 57.3).toFixed(0)) };
}
// Tekerlekleri geometriden bulur: bağlı parçalar içinde yere değen, yandan bakınca daire olan lastikler aranır,
// sonra o silindirin içinde kalan her parça (jant, disk, bijon) aynı tekerleğe verilir. Kaliper gövdede kalır.
export function findWheels(groups, size, opt = {}) {
  const comps = components(groups);
  const dmin = size.y * 0.27, dmax = size.y * 0.72, slots = {};
  // yuvarlaklık: dış çeper noktalarının merkeze uzaklığı tek değer olmalı
  const round = (c) => { let mx = 0, on = 0; const seen = new Set(), R = (c.s[1] + c.s[2]) / 4; for (const f of c.F) for (let k = 0; k < 3; k++) { const i = c.g.I[f + k], y = c.g.P[3 * i + 1] - c.m[1], z = c.g.P[3 * i + 2] - c.m[2], r = Math.hypot(y, z); if (r > mx) mx = r; if (r > R * 0.93) seen.add(Math.floor((Math.atan2(y, z) / Math.PI + 1) * 8) % 16); } return mx < R * 1.07 && seen.size >= 13; };
  for (const c of comps) {
    const [dx, dy, dz] = c.s; if (dy < dmin || dy > dmax || Math.abs(dy - dz) > 0.09 * dy || dx > 0.5 || dx < 0.03 || c.lo[1] > 0.1 * dy || Math.abs(c.m[0]) < size.x * 0.22 || !round(c)) continue;
    const k = (c.m[2] > 0 ? 'on' : 'arka') + '_' + (c.m[0] > 0 ? 'sol' : 'sag'); (slots[k] ??= []).push(c);
  }
  const W = {};
  for (const [k, cs] of Object.entries(slots)) { const b = cs.reduce((a, c) => (c.s[1] > a.s[1] ? c : a)); const lo = Math.min(...cs.map((c) => c.lo[0])), hi = Math.max(...cs.map((c) => c.hi[0])); W[k] = { c: [(lo + hi) / 2, b.m[1], b.m[2]], r: b.s[1] / 2, w: hi - lo, comps: [] }; }
  // bulunamayan köşe, karşı taraftaki tekerleğin aynasıdır
  for (const a of ['on', 'arka']) { const l = W[a + '_sol'], r = W[a + '_sag']; if (l && !r) W[a + '_sag'] = { ...l, c: [-l.c[0], l.c[1], l.c[2]], comps: [], guess: 1 }; if (r && !l) W[a + '_sol'] = { ...r, c: [-r.c[0], r.c[1], r.c[2]], comps: [], guess: 1 }; }
  if (opt.wheels) for (const [k, w] of Object.entries(opt.wheels)) W[k] = { comps: [], ...w };
  if (Object.keys(W).length !== 4) return { ok: false, why: 'bulunan ' + Object.keys(W).join(' ') };
  for (const c of comps) for (const w of Object.values(W)) {
    const e = 0.012 + w.r * 0.02, x0 = w.c[0] - w.w / 2 - 0.05, x1 = w.c[0] + w.w / 2 + 0.05;
    if (c.lo[0] < x0 || c.hi[0] > x1 || c.lo[1] < w.c[1] - w.r - e || c.hi[1] > w.c[1] + w.r + e || c.lo[2] < w.c[2] - w.r - e || c.hi[2] > w.c[2] + w.r + e) continue;
    let far = 0; for (const f of c.F) { const i = c.g.I[f]; far = Math.max(far, Math.hypot(c.g.P[3 * i + 1] - w.c[1], c.g.P[3 * i + 2] - w.c[2])); }
    if (far > w.r + e) continue; w.comps.push(c); break;
  }
  // Eksenden kaçık duran parça takımı (kaliper) dönmez
  let still = 0;
  for (const w of Object.values(W)) {
    const by = new Map(); for (const c of w.comps) (by.get(c.g) ?? by.set(c.g, []).get(c.g)).push(c);
    w.comps = [];
    for (const [g, cs] of by) {
      const cen = (list) => { let A = 0, y = 0, z = 0; for (const c of list) for (const f of c.F) { const p = [0, 1, 2].map((k) => g.I[f + k] * 3).map((i) => [g.P[i], g.P[i + 1], g.P[i + 2]]), u = [0, 1, 2].map((k) => p[1][k] - p[0][k]), v = [0, 1, 2].map((k) => p[2][k] - p[0][k]), a = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); A += a; y += a * (p[0][1] + p[1][1] + p[2][1]) / 3; z += a * (p[0][2] + p[1][2] + p[2][2]) / 3; } return A ? Math.hypot(y / A - w.c[1], z / A - w.c[2]) : 0; };
      // tek başına ortalı olanlar döner; kalanlar birlikte ortalıysa (kollar, bijonlar) yine döner
      const a = cs.filter((c) => cen([c]) < 0.06 * w.r), b = cs.filter((c) => !a.includes(c)); w.comps.push(...a);
      if (!b.length) continue; if (g.role !== 'caliper' && cen(b) < 0.12 * w.r) w.comps.push(...b); else still += b.length;
    }
  }
  return { ok: true, W, still };
}
