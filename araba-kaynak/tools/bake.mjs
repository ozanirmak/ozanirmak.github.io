// Kaynak modeli sayfaya hazırlar: yön, ölçü, malzeme grupları, ışın izlemeli gölge (AO) ve zemin gölgesi.
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { weld, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import * as T from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { cars } from '../src/cars.js';

const SRC = process.env.SRC || 'kaynak';
const id = process.argv[2], car = cars.find((c) => c.id === id);
if (!car) throw new Error('Araba yok: ' + id);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const src = await io.read(`${SRC}/${car.src}`);

// 1. Sahneyi düzleştir, malzemeye göre topla
const groups = new Map(), yaw = new T.Matrix4().makeRotationY(T.MathUtils.degToRad(car.yaw));
for (const node of src.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  const M = new T.Matrix4().fromArray(node.getWorldMatrix()).premultiply(yaw), N = new T.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0;
  for (const p of mesh.listPrimitives()) {
    const mat = p.getMaterial(), role = car.roles[mat.getName()] ?? 'keep:' + mat.getName();
    if (role === 'drop' || p.getMode() !== 4) continue;
    const g = groups.get(role + '|' + (mat.getNormalTexture() || mat.getBaseColorTexture() ? mat.getName() : '')) ?? { role, mat, P: [], N: [], U: [], I: [] };
    groups.set(role + '|' + (mat.getNormalTexture() || mat.getBaseColorTexture() ? mat.getName() : ''), g);
    const pa = p.getAttribute('POSITION'), na = p.getAttribute('NORMAL'), ua = p.getAttribute('TEXCOORD_0'), base = g.P.length / 3, e = [], v = new T.Vector3();
    for (let i = 0; i < pa.getCount(); i++) {
      v.fromArray(pa.getElement(i, e)).applyMatrix4(M); g.P.push(v.x, v.y, v.z);
      v.fromArray(na.getElement(i, e)).applyMatrix3(N).normalize(); g.N.push(v.x, v.y, v.z);
      if (ua) { ua.getElement(i, e); g.U.push(e[0], e[1]); } else g.U.push(0, 0);
    }
    const ix = p.getIndices(), n = ix ? ix.getCount() : pa.getCount();
    for (let i = 0; i < n; i += 3) { const a = [0, 1, 2].map((k) => base + (ix ? ix.getScalar(i + k) : i + k)); g.I.push(a[0], a[flip ? 2 : 1], a[flip ? 1 : 2]); }
  }
}
// 2. Metreye ölçekle, ortala, zemine oturt
const box = new T.Box3(), v = new T.Vector3();
for (const g of groups.values()) for (let i = 0; i < g.P.length; i += 3) box.expandByPoint(v.fromArray(g.P, i));
const size = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), s = car.length / size.z;
for (const g of groups.values()) for (let i = 0; i < g.P.length; i += 3) { g.P[i] = (g.P[i] - c.x) * s; g.P[i + 1] = (g.P[i + 1] - box.min.y) * s; g.P[i + 2] = (g.P[i + 2] - c.z) * s; }
size.multiplyScalar(s);
if (car.platePush) for (const g of groups.values()) if (g.role === 'plate') for (let i = 2; i < g.P.length; i += 3) g.P[i] += Math.sign(g.P[i]) * car.platePush;
console.log(id, 'boyut', size.toArray().map((x) => x.toFixed(2)).join(' × '));

// 2b. Kaynağın normalleri bozuksa kırılma açısına göre yeniden hesapla
if (car.crease) {
  const cos = Math.cos(T.MathUtils.degToRad(car.crease)), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), key = (P, i) => Math.round(P[3 * i] * 5000) + ',' + Math.round(P[3 * i + 1] * 5000) + ',' + Math.round(P[3 * i + 2] * 5000);
  for (const g of groups.values()) {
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
// 2c. Tekerleği tek tarafta olan modelde diğer tarafa ayna kopya
if (car.mirrorWheels) for (const g of groups.values()) {
  if (!car.mirrorWheels.roles.includes(g.role)) continue;
  const sgn = car.mirrorWheels.from, add = [], n0 = g.I.length;
  for (let f = 0; f < n0; f += 3) { const t3 = [g.I[f], g.I[f + 1], g.I[f + 2]]; if (t3.every((i) => g.P[3 * i] * sgn > 0.45 && g.P[3 * i + 1] < 0.72)) add.push(t3); }
  for (const t3 of add) for (const i of [t3[0], t3[2], t3[1]]) { g.I.push(g.P.length / 3); g.P.push(-g.P[3 * i], g.P[3 * i + 1], g.P[3 * i + 2]); g.N.push(-g.N[3 * i], g.N[3 * i + 1], g.N[3 * i + 2]); g.U.push(g.U[2 * i], g.U[2 * i + 1]); }
  console.log('  ayna', g.role, add.length);
}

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
for (const g of groups.values()) {
  skip = g.role === 'paint' ? car.aoSkip ?? 0 : 0;
  const m = g.P.length / 3, seen = new Map(); g.A = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const k = [0, 1, 2].map((j) => Math.round(g.P[3 * i + j] * 2000)).join() + [0, 1, 2].map((j) => Math.round(g.N[3 * i + j] * 6)).join();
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
for (const g of groups.values()) {
  const keep = g.role.startsWith('keep:'), textured = keep || g.role === 'atlas' || (g.mat.getNormalTexture() && !car.flat);
  const m = doc.createMaterial(g.role).setDoubleSided(true);
  if (keep) m.setBaseColorFactor(g.mat.getBaseColorFactor()).setMetallicFactor(g.mat.getMetallicFactor()).setRoughnessFactor(g.mat.getRoughnessFactor()).setAlphaMode(g.mat.getAlphaMode()).setEmissiveFactor(g.mat.getEmissiveFactor());
  if (keep || g.role === 'atlas') m.setBaseColorTexture(await tex(g.mat.getBaseColorTexture(), { mask: g.role === 'atlas' && car.maskHue })).setMetallicRoughnessTexture(await tex(g.mat.getMetallicRoughnessTexture()));
  if (textured && !clear.has(g.role) && !(car.flat && !keep)) m.setNormalTexture(await tex(g.mat.getNormalTexture(), { q: 92 }));
  const A = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const p = doc.createPrimitive().setMaterial(m).setIndices(A('SCALAR', new Uint32Array(g.I))).setAttribute('POSITION', A('VEC3', new Float32Array(g.P))).setAttribute('NORMAL', A('VEC3', new Float32Array(g.N)))
    .setAttribute('_AO', A('SCALAR', Uint8Array.from(g.A, (x) => Math.round(255 * Math.min(1, Math.max(0, x))))).setNormalized(true));
  if (m.getBaseColorTexture() || m.getNormalTexture()) p.setAttribute('TEXCOORD_0', A('VEC2', new Float32Array(g.U)));
  scene.addChild(doc.createNode(g.role).setMesh(doc.createMesh(g.role).addPrimitive(p))); tris += g.I.length / 3;
}
doc.getRoot().getAsset().extras = { title: car.credit.title, author: car.credit.by, license: car.credit.license, source: car.credit.url, changes: 'yön, ölçü, malzeme grupları, AO, sıkıştırma' };
await doc.transform(weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const io2 = io; await io2.write(`public/models/${id}.glb`, doc);
await sharp(shadow).toFile(`public/models/${id}-golge.webp`);
const fs = await import('fs');
fs.writeFileSync(`public/models/${id}.json`, JSON.stringify({ size: size.toArray().map((x) => +x.toFixed(3)), pad }));
console.log('  üçgen', tris, 'dosya', (fs.statSync(`public/models/${id}.glb`).size / 1e6).toFixed(2) + ' MB');
