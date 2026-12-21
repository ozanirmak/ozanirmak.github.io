// Kaynak modeli sayfaya hazırlar: yön, ölçü, malzeme grupları, ışın izlemeli gölge (AO) ve zemin gölgesi.
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { weld, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import * as T from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { cars } from '../src/cars.js';
import { findWheels, straighten, components } from './teker.mjs';
import { onlyCar, autoYaw } from './sahne.mjs';

const SRC = process.env.SRC || 'kaynak';
const id = process.argv[2], car = cars.find((c) => c.id === id);
if (!car) throw new Error('Araba yok: ' + id);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const src = await io.read(`${SRC}/${car.src}`);

// Üçgenin sarımı normaliyle ters düşerse iki yüzlü malzeme onu içeriden aydınlatır (kara panel); sarımı normale uydur
const fA = new T.Vector3(), fB = new T.Vector3(), fC = new T.Vector3(); let turned = 0;
function faceOut(g) {
  const n = g.I.length, [i, j, k] = [g.I[n - 3], g.I[n - 2], g.I[n - 1]]; fA.fromArray(g.P, 3 * i); fB.fromArray(g.P, 3 * j).sub(fA); fC.fromArray(g.P, 3 * k).sub(fA); fB.cross(fC);
  if (fB.x * (g.N[3 * i] + g.N[3 * j] + g.N[3 * k]) + fB.y * (g.N[3 * i + 1] + g.N[3 * j + 1] + g.N[3 * k + 1]) + fB.z * (g.N[3 * i + 2] + g.N[3 * j + 2] + g.N[3 * k + 2]) < 0) { g.I[n - 2] = k; g.I[n - 1] = j; turned++; }
}
// 1. Sahneyi düzleştir, malzemeye göre topla
const groups = new Map(), yaw = new T.Matrix4().makeRotationY(T.MathUtils.degToRad(+car.yaw || 0));
if (car.up) yaw.multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(...car.up.map((x) => T.MathUtils.degToRad(x)))));
for (const node of src.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  const M = new T.Matrix4().fromArray(node.getWorldMatrix()).premultiply(yaw), N = new T.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0;
  for (const p of mesh.listPrimitives()) {
    const mat = p.getMaterial(); if (!mat) continue; const role = car.roles[mat.getName()] ?? 'keep:' + mat.getName();
    if (role === 'drop' || p.getMode() !== 4) continue;
    const g = groups.get(role + '|' + (mat.getNormalTexture() || mat.getBaseColorTexture() ? mat.getName() : '')) ?? { role, mat, P: [], N: [], U: [], I: [] };
    groups.set(role + '|' + (mat.getNormalTexture() || mat.getBaseColorTexture() ? mat.getName() : ''), g);
    const pa = p.getAttribute('POSITION'), na = p.getAttribute('NORMAL'), ti = mat.getBaseColorTextureInfo() ?? mat.getNormalTextureInfo(), ua = p.getAttribute('TEXCOORD_' + (ti?.getTexCoord() ?? 0)) ?? p.getAttribute('TEXCOORD_0'), tt = ti?.getExtension('KHR_texture_transform'), base = g.P.length / 3, e = [], v = new T.Vector3();
    for (let i = 0; i < pa.getCount(); i++) {
      v.fromArray(pa.getElement(i, e)).applyMatrix4(M); g.P.push(v.x, v.y, v.z);
      if (na) v.fromArray(na.getElement(i, e)).applyMatrix3(N).normalize(); else { v.set(0, 1, 0); g.bare = true; } g.N.push(v.x, v.y, v.z);
      if (ua) {
        ua.getElement(i, e);
        if (tt) { const [ox, oy] = tt.getOffset(), [sx, sy] = tt.getScale(), a = tt.getRotation(), x = e[0] * sx, y = e[1] * sy; e[0] = Math.cos(a) * x + Math.sin(a) * y + ox; e[1] = -Math.sin(a) * x + Math.cos(a) * y + oy; }
        g.U.push(e[0], e[1]);
      } else g.U.push(0, 0);
    }
    const ix = p.getIndices(), n = ix ? ix.getCount() : pa.getCount();
    for (let i = 0; i < n; i += 3) { const a = [0, 1, 2].map((k) => base + (ix ? ix.getScalar(i + k) : i + k)); g.I.push(a[0], a[flip ? 2 : 1], a[flip ? 1 : 2]); if (na && !car.crease) faceOut(g); }
  }
}
if (turned) console.log('  ters yüz düzeltildi', turned);
// 1b. Tek araba kalsın: zemin levhaları ve yandaki nesneler atılır. Yön dış çizgiden, ön taraf farlardan bulunur
if (car.tek) onlyCar(groups, car);
if (car.yaw === 'oto') console.log('  yön', autoYaw(groups, car));

// 2. Metreye ölçekle, ortala, zemine oturt
const box = new T.Box3(), v = new T.Vector3();
for (const g of groups.values()) for (let i = 0; i < g.P.length; i += 3) box.expandByPoint(v.fromArray(g.P, i));
const size = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), s = car.length / size.z;
for (const g of groups.values()) for (let i = 0; i < g.P.length; i += 3) { g.P[i] = (g.P[i] - c.x) * s; g.P[i + 1] = (g.P[i + 1] - box.min.y) * s; g.P[i + 2] = (g.P[i + 2] - c.z) * s; }
size.multiplyScalar(s);
if (car.platePush) for (const g of groups.values()) if (g.role === 'plate') for (let i = 2; i < g.P.length; i += 3) g.P[i] += Math.sign(g.P[i]) * car.platePush;
console.log(id, 'boyut', size.toArray().map((x) => x.toFixed(2)).join(' × '));

// 2b. Kaynağın normalleri bozuksa kırılma açısına göre yeniden hesapla
if (car.crease || [...groups.values()].some((g) => g.bare)) {
  const cos = Math.cos(T.MathUtils.degToRad(car.crease || 38)), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), key = (P, i) => Math.round(P[3 * i] * 5000) + ',' + Math.round(P[3 * i + 1] * 5000) + ',' + Math.round(P[3 * i + 2] * 5000);
  for (const g of groups.values()) {
    if (!car.crease && !g.bare) continue;
    const at = new Map(), face = [], P = [], N = [], U = [], I = [];
    for (let f = 0; f < g.I.length; f += 3) {
      const [i, j, k] = [g.I[f], g.I[f + 1], g.I[f + 2]]; A.fromArray(g.P, 3 * i); B.fromArray(g.P, 3 * j).sub(A); C.fromArray(g.P, 3 * k).sub(A);
      const fn = new T.Vector3().crossVectors(B, C), area = fn.length(); fn.normalize(); face.push([fn, area]);
      for (const q of [i, j, k]) { const h = key(g.P, q); (at.get(h) ?? at.set(h, []).get(h)).push(f / 3); }
    }
    for (let f = 0; f < g.I.length; f++) {
      const q = g.I[f], [fn, area] = face[Math.floor(f / 3)]; A.set(0, 0, 0);
      if (area > 1e-12) for (const o of at.get(key(g.P, q))) { const [on, oa] = face[o], d = on.dot(fn); if (d > cos) A.addScaledVector(on, oa); else if (-d > cos) A.addScaledVector(on, -oa); }
      if (A.lengthSq() < 1e-20) A.fromArray(g.N, 3 * q); A.normalize();
      I.push(P.length / 3); P.push(g.P[3 * q], g.P[3 * q + 1], g.P[3 * q + 2]); N.push(A.x, A.y, A.z); U.push(g.U[2 * q], g.U[2 * q + 1]);
    }
    Object.assign(g, { P, N, U, I });
  }
}
// 2b2. Çok yoğun kaynak (milyon üçgen) göze görünmeyecek kadar seyreltilir; sınır 0,8 mm sapma
const count = () => [...groups.values()].reduce((a, g) => a + g.I.length / 3, 0), MAXTRI = car.maxTri ?? 320000;
if (count() > MAXTRI * 1.25) {
  await MeshoptSimplifier.ready; const was = count(), ratio = MAXTRI / was;
  for (const g of groups.values()) {
    if (g.I.length < 900) continue; const n = g.P.length / 3, A = new Float32Array(n * 5); for (let i = 0; i < n; i++) A.set([g.N[3 * i], g.N[3 * i + 1], g.N[3 * i + 2], g.U[2 * i], g.U[2 * i + 1]], 5 * i);
    const [I] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(g.I), new Float32Array(g.P), 3, A, 5, [0.4, 0.4, 0.4, 0.5, 0.5], null, Math.max(300, Math.floor(g.I.length / 3 * ratio) * 3), 0.0012, ['ErrorAbsolute']);
    const map = new Map(), o = { P: [], N: [], U: [], I: [] };
    for (const i of I) { let j = map.get(i); if (j === undefined) { map.set(i, j = map.size); for (let k = 0; k < 3; k++) { o.P.push(g.P[3 * i + k]); o.N.push(g.N[3 * i + k]); } o.U.push(g.U[2 * i], g.U[2 * i + 1]); } o.I.push(j); }
    Object.assign(g, o);
  }
  console.log('  seyreltildi', was, '→', count());
}
// 2c. Tekerleği tek tarafta olan modelde diğer tarafa ayna kopya
if (car.mirrorWheels) for (const g of groups.values()) {
  if (!car.mirrorWheels.roles.includes(g.role)) continue;
  const sgn = car.mirrorWheels.from, add = [], n0 = g.I.length;
  for (let f = 0; f < n0; f += 3) { const t3 = [g.I[f], g.I[f + 1], g.I[f + 2]]; if (t3.every((i) => g.P[3 * i] * sgn > 0.45 && g.P[3 * i + 1] < 0.72)) add.push(t3); }
  for (const t3 of add) for (const i of [t3[0], t3[2], t3[1]]) { g.I.push(g.P.length / 3); g.P.push(-g.P[3 * i], g.P[3 * i + 1], g.P[3 * i + 2]); g.N.push(-g.N[3 * i], g.N[3 * i + 1], g.N[3 * i + 2]); g.U.push(g.U[2 * i], g.U[2 * i + 1]); }
  console.log('  ayna', g.role, add.length);
}

// 2d. Tekerlekleri ayrı parçalara böl: her biri kendi merkezine göre çizilir, sürüş sahnesi döndürebilir
const bent = car.wheels ? { n: 0 } : straighten(groups, size); if (bent.n) console.log('  düzeltildi', bent.deg.join(' '), 'derece', bent.n);
const found = findWheels(groups, size, car);
if (process.env.DUZ) { console.log('DUZ', id, bent.n ? bent.deg.join(' ') : '-'); process.exit(); }
const wheels = found.ok ? found.W : null;
if (wheels) {
  const take = new Map(); for (const [k, w] of Object.entries(wheels)) for (const c of w.comps) for (const f of c.F) (take.get(c.g) ?? take.set(c.g, new Map()).get(c.g)).set(f, k);
  for (const [key, g] of [...groups]) {
    const m = take.get(g); if (!m) continue; const part = {};
    for (let f = 0; f < g.I.length; f += 3) (part[m.get(f) ?? ''] ??= []).push(g.I[f], g.I[f + 1], g.I[f + 2]);
    groups.delete(key);
    for (const [k, I] of Object.entries(part)) { const o = { ...g, P: [], N: [], U: [], I: [], wheel: k || null }, map = new Map(); for (const i of I) { let j = map.get(i); if (j === undefined) { j = map.size; map.set(i, j); o.P.push(g.P[3 * i], g.P[3 * i + 1], g.P[3 * i + 2]); o.N.push(g.N[3 * i], g.N[3 * i + 1], g.N[3 * i + 2]); o.U.push(g.U[2 * i], g.U[2 * i + 1]); } o.I.push(j); } groups.set(key + '|' + k, o); }
  }
  console.log('  teker', Object.entries(wheels).map(([k, w]) => `${k}${w.guess ? '?' : ''} r${w.r.toFixed(2)} ${w.comps.reduce((a, c) => a + c.F.length, 0)}`).join(' · '), 'sabit', found.still);
} else console.log('  TEKER YOK', found.why);

// 3. AO: camlar ışığı geçirir, geri kalanı engeller
const clear = new Set(['glass', 'lens']);
const op = [...groups.values()].filter((g) => !clear.has(g.role)), all = [];
for (const g of op) for (const i of g.I) all.push(g.P[3 * i], g.P[3 * i + 1], g.P[3 * i + 2]);
const geo = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(all), 3));
const bvh = new MeshBVH(geo, { maxLeafSize: 4 }), ray = new T.Ray(), R = 40;
const dirs = Array.from({ length: R }, (_, i) => { const r = Math.sqrt((i + 0.5) / R), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
let skip = 0;
const n = new T.Vector3(), t = new T.Vector3(), b = new T.Vector3();
const many = Array.from({ length: 220 }, (_, i) => { const r = Math.sqrt((i + 0.5) / 220), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
const ao = (px, py, pz, reach, ground, rot, set = dirs) => {
  t.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(); b.crossVectors(n, t);
  const cr = Math.cos(rot), sr = Math.sin(rot); let sum = 0;
  for (const d of set) {
    const x = d[0] * cr - d[1] * sr, y = d[0] * sr + d[1] * cr;
    ray.direction.set(0, 0, 0).addScaledVector(t, x).addScaledVector(b, y).addScaledVector(n, d[2]).normalize();
    ray.origin.set(px, py, pz).addScaledVector(n, 0.004).addScaledVector(ray.direction, skip);
    const h = bvh.raycastFirst(ray, T.DoubleSide, 0, reach);
    let o = h ? 1 - (h.distance / reach) ** 2 : 0;
    if (ground && ray.direction.y < 0) o = Math.max(o, 0.45 * Math.max(0, 1 - py / -ray.direction.y / 1.5));
    sum += o;
  }
  return 1 - sum / set.length;
};
let t0 = Date.now();
// Kimi kaynakta kapı ya da tampon normali içe bakar, o panel kara çıkar. Arka yüzü belirgin daha açıkta olan parça çevrilir
let inward = 0;
for (const c of components(groups, car.yuzey)) {
  const g = c.g; if (g.wheel || /glass|lens/.test(g.role) || Math.max(...c.s) < 0.12) continue;
  const step = Math.max(1, Math.floor(c.F.length / 40)) , few = dirs.slice(0, 24); let a = 0, z = 0, k = 0;
  for (let q = 0; q < c.F.length; q += step) { const i = g.I[c.F[q]]; n.fromArray(g.N, 3 * i); if (n.lengthSq() < 0.5) continue; a += ao(g.P[3 * i], g.P[3 * i + 1], g.P[3 * i + 2], 0.9, true, q, few); n.negate(); z += ao(g.P[3 * i], g.P[3 * i + 1], g.P[3 * i + 2], 0.9, true, q, few); k++; }
  if (!k || z / k < 0.45 || z / k < a / k + 0.25) continue;
  inward += c.F.length; const V = new Set(); for (const f of c.F) { V.add(g.I[f]).add(g.I[f + 1]).add(g.I[f + 2]); const x = g.I[f + 1]; g.I[f + 1] = g.I[f + 2]; g.I[f + 2] = x; }
  for (const v of V) for (let e = 0; e < 3; e++) g.N[3 * v + e] *= -1;
}
if (inward) console.log('  içe bakan panel', inward);
if (process.env.DRY) { console.log('SONUC', id, turned, inward); process.exit(); }
for (const g of groups.values()) {
  skip = g.role === 'paint' ? car.aoSkip ?? 0 : 0;
  const m = g.P.length / 3, seen = new Map(); g.A = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const k = [0, 1, 2].map((j) => Math.round(g.P[3 * i + j] * 2000)).join() + [0, 1, 2].map((j) => Math.round(g.N[3 * i + j] * 6)).join();
    if (g.wheel) { // sürüşte kullanılacak gölge: yalnız tekerleğin kendisi, dönerken leke gezmez
      const w = wheels[g.wheel], a = (g.B ??= new Float32Array(m)), r = Math.hypot(g.P[3 * i + 1] - w.c[1], g.P[3 * i + 2] - w.c[2]) / w.r, x = (g.P[3 * i] - w.c[0]) * Math.sign(w.c[0]) / (w.w / 2 + 0.01);
      a[i] = Math.min(1, 0.42 + 0.38 * Math.max(0, x) + 0.25 * Math.max(0, r - 0.6) / 0.4);
    }
    if (!seen.has(k)) { n.fromArray(g.N, 3 * i); seen.set(k, n.lengthSq() < 0.5 ? 1 : ao(g.P[3 * i], g.P[3 * i + 1], g.P[3 * i + 2], 0.9, true, (i * 0.618) % 6.283)); }
    g.A[i] = seen.get(k);
  }
}
console.log('  AO', ((Date.now() - t0) / 1000).toFixed(1) + ' sn');

// 4. Zemin gölgesi: gökyüzü görünürlüğü, genişliği uzunluğundan bağımsız sabit pay (0.9 m)
skip = 0; t0 = Date.now(); const pad = 0.9, W = 144, H = Math.round((W * (size.z + 2 * pad)) / (size.x + 2 * pad)), sh = Buffer.alloc(W * H); n.set(0, 1, 0);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const px = ((x + 0.5) / W - 0.5) * (size.x + 2 * pad), pz = ((y + 0.5) / H - 0.5) * (size.z + 2 * pad);
  const e = Math.min(1, Math.min(x, W - 1 - x, y, H - 1 - y) / (W * 0.16)), edge = e * e * (3 - 2 * e);
  sh[y * W + x] = Math.round(255 * edge * (1 - ao(px, 0, pz, 2.2, false, 0, many)));
}
const shadow = await sharp(sh, { raw: { width: W, height: H, channels: 1 } }).blur(1.1).resize(W * 4, H * 4, { kernel: 'cubic' }).webp({ quality: 90 }).toBuffer();
console.log('  zemin', ((Date.now() - t0) / 1000).toFixed(1) + ' sn');

// 5. Dokular. Atlas arabada boya bölgesi alfa kanalına yazılır, böylece renk değişebilir
const doc = new Document(), buf = doc.createBuffer(), texCache = new Map();
const MAX = car.texMax || 2048;
async function tex(x, o = {}) {
  if (!x) return null; if (texCache.has(x)) return texCache.get(x);
  let im = sharp(Buffer.from(x.getImage())).resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true });
  if (o.mask) {
    const { data, info } = await im.removeAlpha().raw().toBuffer({ resolveWithObject: true }), out = Buffer.alloc(info.width * info.height * 4), [h0, h1] = o.mask;
    for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
      const r = data[i], g = data[i + 1], bb = data[i + 2], mx = Math.max(r, g, bb), mn = Math.min(r, g, bb), d = mx - mn;
      const h = d ? (mx === r ? ((g - bb) / d + 6) % 6 : mx === g ? (bb - r) / d + 2 : (r - g) / d + 4) * 60 : -1;
      const m = h > h0 && h < h1 ? Math.min(1, Math.max(0, (d / mx - 0.12) / 0.25)) : 0;
      out[j] = r; out[j + 1] = g; out[j + 2] = bb; out[j + 3] = Math.round(255 * m);
    }
    im = sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
  }
  const k = doc.createTexture(x.getName()).setMimeType('image/webp').setImage(new Uint8Array(await im.webp({ quality: o.q ?? 86, exact: true, alphaQuality: 90 }).toBuffer()));
  texCache.set(x, k); return k;
}
doc.createExtension((await import('@gltf-transform/extensions')).EXTTextureWebP).setRequired(true);
const scene = doc.createScene(id); let tris = 0;
const wn = {}; if (wheels) for (const [k, w] of Object.entries(wheels)) scene.addChild(wn[k] = doc.createNode('teker_' + k).setTranslation(w.c));
for (const g of groups.values()) {
  const keep = g.role.startsWith('keep:'), tx = keep || g.role === 'livery' || g.role === 'atlas', textured = tx || (g.mat.getNormalTexture() && !car.flat);
  const m = doc.createMaterial(g.role).setDoubleSided(true);
  if (keep || g.role === 'livery') m.setBaseColorFactor(g.mat.getBaseColorFactor()).setMetallicFactor(g.mat.getMetallicFactor()).setRoughnessFactor(g.mat.getRoughnessFactor()).setAlphaMode(g.mat.getAlphaMode()).setEmissiveFactor(g.mat.getEmissiveFactor());
  if (tx) m.setBaseColorTexture(await tex(g.mat.getBaseColorTexture(), { mask: g.role === 'atlas' && car.maskHue })).setMetallicRoughnessTexture(await tex(g.mat.getMetallicRoughnessTexture()));
  if (textured && !clear.has(g.role) && !(car.flat && !keep)) m.setNormalTexture(await tex(g.mat.getNormalTexture(), { q: 92 }));
  if (g.wheel) { const c = wheels[g.wheel].c; for (let i = 0; i < g.P.length; i++) g.P[i] -= c[i % 3]; }
  const A = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const p = doc.createPrimitive().setMaterial(m).setIndices(A('SCALAR', new Uint32Array(g.I))).setAttribute('POSITION', A('VEC3', new Float32Array(g.P))).setAttribute('NORMAL', A('VEC3', new Float32Array(g.N)))
    .setAttribute('_AO', A('SCALAR', Uint8Array.from(g.A, (x) => Math.round(255 * Math.min(1, Math.max(0, x))))).setNormalized(true));
  if (g.B) p.setAttribute('_AOD', A('SCALAR', Uint8Array.from(g.B, (x) => Math.round(255 * x))).setNormalized(true));
  if (m.getBaseColorTexture() || m.getNormalTexture()) p.setAttribute('TEXCOORD_0', A('VEC2', new Float32Array(g.U)));
  (g.wheel ? wn[g.wheel] : scene).addChild(doc.createNode(g.role).setMesh(doc.createMesh(g.role).addPrimitive(p))); tris += g.I.length / 3;
}
doc.getRoot().getAsset().extras = { title: car.credit.title, author: car.credit.by, license: car.credit.license, source: car.credit.url, changes: 'yön, ölçü, malzeme grupları, AO, sıkıştırma' };
await doc.transform(weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const io2 = io; await io2.write(`public/models/${id}.glb`, doc);
await sharp(shadow).toFile(`public/models/${id}-golge.webp`);
const fs = await import('fs');
fs.writeFileSync(`public/models/${id}.json`, JSON.stringify({ size: size.toArray().map((x) => +x.toFixed(3)), pad, ...(wheels && { teker: Object.fromEntries(Object.entries(wheels).map(([k, w]) => [k, { m: w.c.map((x) => +x.toFixed(4)), r: +w.r.toFixed(4), g: +w.w.toFixed(3) }])), onAks: +((wheels.on_sol.c[2] + wheels.on_sag.c[2]) / 2).toFixed(4), arkaAks: +((wheels.arka_sol.c[2] + wheels.arka_sag.c[2]) / 2).toFixed(4) }) }));
console.log('  üçgen', tris, 'dosya', (fs.statSync(`public/models/${id}.glb`).size / 1e6).toFixed(2) + ' MB');
