import * as T from 'three';
// Bağlı parçalar: aynı noktayı paylaşan üçgenler
export function parts(groups, tol) {
  const out = [];
  for (const g of groups.values()) {
    const id = new Map(), n = g.P.length / 3, rep = new Int32Array(n), par = [];
    for (let i = 0; i < n; i++) { const k = Math.round(g.P[3 * i] / tol) + ',' + Math.round(g.P[3 * i + 1] / tol) + ',' + Math.round(g.P[3 * i + 2] / tol); let r = id.get(k); if (r === undefined) { r = par.length; par.push(r); id.set(k, r); } rep[i] = r; }
    const find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
    for (let f = 0; f < g.I.length; f += 3) for (const k of [1, 2]) { const a = find(rep[g.I[f]]), b = find(rep[g.I[f + k]]); if (a !== b) par[b] = a; }
    const by = new Map();
    for (let f = 0; f < g.I.length; f += 3) { const r = find(rep[g.I[f]]); let c = by.get(r); if (!c) { by.set(r, c = { g, F: [], b: new T.Box3() }); out.push(c); } c.F.push(f); for (let k = 0; k < 3; k++) { const i = 3 * g.I[f + k]; c.b.expandByPoint(new T.Vector3(g.P[i], g.P[i + 1], g.P[i + 2])); } }
  }
  return out;
}
export function onlyCar(groups, car) {
  const box = new T.Box3(), v = new T.Vector3(); for (const g of groups.values()) for (let i = 0; i < g.P.length; i += 3) box.expandByPoint(v.fromArray(g.P, i));
  const S = box.getSize(new T.Vector3()); let P = parts(groups, Math.max(S.x, S.z) / 40000);
  if (car.kes) P = P.filter((c) => { const x = ((c.b.min.x + c.b.max.x) / 2 - box.min.x) / S.x; return x > car.kes[0] && x < car.kes[1] && c.b.max.x - c.b.min.x < (car.kes[1] - car.kes[0]) * S.x; });
  // Kabuk: en büyük parça sahnenin tamamıysa ve araba değilse (zemin, fon, kaide) at
  for (let k = 0; k < 6; k++) {
    const all = new T.Box3(); P.forEach((c) => all.union(c.b)); const s = all.getSize(new T.Vector3());
    const big = P.filter((c) => { const z = c.b.getSize(new T.Vector3()); return (z.x > 0.93 * s.x && z.z > 0.93 * s.z && (c.F.length < 3000 || z.y < 0.05 * Math.max(z.x, z.z))) || (z.y < 0.012 * Math.max(z.x, z.z) && Math.min(z.x, z.z) > 0.33 * Math.min(s.x, s.z)); });
    if (!big.length || big.length === P.length) break; P = P.filter((c) => !big.includes(c));
  }
  // En çok üçgenli parçadan başla, değen kutuları ekle
  const all = new T.Box3(); P.forEach((c) => all.union(c.b)); const seed = P.reduce((a, c) => (c.F.length > a.F.length ? c : a)), grow = seed.b.clone(), take = new Set([seed]);
  for (let ch = true; ch;) { ch = false; const s = grow.getSize(new T.Vector3()), q = grow.clone().expandByScalar(0.012 * Math.max(s.x, s.y, s.z)); for (const c of P) if (!take.has(c) && q.intersectsBox(c.b)) { take.add(c); grow.union(c.b); ch = true; } }
  const keep = new Map(); for (const c of take) (keep.get(c.g) ?? keep.set(c.g, []).get(c.g)).push(c);
  for (const [k, g] of [...groups]) {
    const cs = keep.get(g); if (!cs) { groups.delete(k); continue; }
    const m = new Map(), o = { P: [], N: [], U: [], I: [] };
    for (const c of cs) for (const f of c.F) for (let t = 0; t < 3; t++) { const i = g.I[f + t]; let j = m.get(i); if (j === undefined) { j = m.size; m.set(i, j); for (let a = 0; a < 3; a++) { o.P.push(g.P[3 * i + a]); o.N.push(g.N[3 * i + a]); } o.U.push(g.U[2 * i], g.U[2 * i + 1]); } o.I.push(j); }
    Object.assign(g, o);
  }
  console.log('  tek', take.size + '/' + P.length, grow.getSize(v).toArray().map((x) => x.toPrecision(3)).join(' × '));
}
export function autoYaw(groups, car) {
  const X = [], v = new T.Vector3(); let n = 0; for (const g of groups.values()) n += g.P.length / 3; const st = Math.max(1, Math.floor(n / 30000));
  let c = 0; for (const g of groups.values()) for (let i = 0; i < g.P.length; i += 3) if (c++ % st === 0) X.push([g.P[i], g.P[i + 2]]);
  let best = [Infinity, 0]; const area = (d) => { const a = (d * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of X) { const p = co * x + si * z, q = -si * x + co * z; if (p < x0) x0 = p; if (p > x1) x1 = p; if (q < z0) z0 = q; if (q > z1) z1 = q; } return [(x1 - x0) * (z1 - z0), x1 - x0, z1 - z0]; };
  for (let d = 0; d < 90; d += 1) { const a = area(d)[0]; if (a < best[0]) best = [a, d]; }
  for (let d = best[1] - 1; d <= best[1] + 1; d += 0.1) { const a = area(d)[0]; if (a < best[0]) best = [a, d]; }
  let d = best[1]; const near = Math.round(d / 90) * 90; if (Math.abs(d - near) < 4 || area(near)[0] < best[0] * 1.03) d = near; const [, w, l] = area(d); if (w > l) d += 90;
  const rot = (deg) => { const R = new T.Matrix4().makeRotationY((deg * Math.PI) / 180), Q = new T.Matrix3().setFromMatrix4(R); for (const g of groups.values()) for (let i = 0; i < g.P.length; i += 3) { v.fromArray(g.P, i).applyMatrix4(R).toArray(g.P, i); v.fromArray(g.N, i).applyMatrix3(Q).toArray(g.N, i); } };
  rot(d);
  const z = (roles) => { let s = 0, k = 0; for (const g of groups.values()) if (roles.includes(g.role)) for (let i = 2; i < g.P.length; i += 3) { s += g.P[i]; k++; } return k ? s / k : null; }, w1 = z(['lamp', 'lens', 'bulb']), r1 = z(['red', 'redglass']);
  let mid = 0, k = 0; for (const g of groups.values()) for (let i = 2; i < g.P.length; i += 30) { mid += g.P[i]; k++; } mid /= k;
  let back = w1 != null && r1 != null ? w1 < r1 : r1 != null ? r1 > mid : w1 != null ? w1 < mid : false; if (car.flip) back = !back; if (back) rot(180);
  return `${d.toFixed(1)}${back ? '+180' : ''} far ${w1 != null} stop ${r1 != null}`;
}
