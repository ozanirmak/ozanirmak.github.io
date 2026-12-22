// Vitrin arabalarını yükler: aynı model, aynı boya ve malzemeler; ek olarak dönen tekerlek ve çevreyi yansıtan küp
import * as T from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { cars as tumu } from '@vitrin/cars.js'; import { haric } from './haric.js'; import { make, paintMaterial, withAO } from '@vitrin/materials.js'; import { G, yama } from './ortak.js'; import { hasarHazirla, Hasar, hasarYama } from './hasar.js';
export const cars = tumu.filter((c) => !haric.includes(c.id));
// Motoru arkada ya da ortada olanlar
const ARKA = new Set(['911', '911-c4s', '930', 'beetle', 'carrera-gt', 'aventador', 'gallardo', 'veneno', 'veyron', 'zonda', 'r8', 'elise', 'one1', 'fiat850', 't1', 't2', 'twingo', 'roadster', 'damas']);
const ld = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register((p) => { p.textureLoader = new T.TextureLoader(p.options.manager); return { name: 'img' }; }), tl = new T.TextureLoader();
export const uKup = { value: null }, uTers = { value: new T.Matrix4() }, uKupGuc = { value: 1 }, uMip = { value: 7 };
const yanV = (v) => v.replace('vObj=(modelMatrix*vec4(position,1.)).xyz', 'vObj=(uTers*modelMatrix*vec4(position,1.)).xyz');
const yanF = (f) => f.replace('#include <lights_fragment_maps>', T.ShaderChunk.lights_fragment_maps.replace(/getIBLRadiance\(/g, 'arYansi('));
const yanFB = `\nuniform samplerCube uKup; uniform float uKupGuc,uMip; vec3 arYansi(const in vec3 V,const in vec3 N,const in float r){ vec3 R=reflect(-V,N); R=normalize(mix(R,N,r*r)); R=normalize((vec4(R,0.)*viewMatrix).xyz); vec3 k=textureLod(uKup,R,sqrt(r)*uMip*.92).rgb; k*=1.-.62*smoothstep(-.02,-.55,R.y); return k*uKupGuc; }`;
// MX-5: camlar tek dokunun içinde düz mavi boyalı, o renk koyu cama çevrilir
const maviCam = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat camM=smoothstep(1.7,2.6,diffuseColor.b/max(diffuseColor.r,.004))*step(diffuseColor.g*1.12,diffuseColor.b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.015,.017),camM);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.04,camM);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-camM;'); }; maviCam.key = 'aomavi';
export const parlak = (m) => yama(m, { ad: 'ar' + (m.map ? 'm' : '') + (m.normalMap ? 'n' : ''), u: { uKup, uTers, uKupGuc, uMip }, vb: '\nuniform mat4 uTers;', v: yanV, fb: yanFB, f: yanF });
export async function arabaYukle(car, ilerle, ince = 0.085) {
  const gl = (e) => e.total && ilerle?.(e.loaded / e.total); let g, meta, sh;
  if (PAKET) { g = await ld.loadAsync(MODEL + car.id + '.glb', gl); const e = g.parser.json.extras; meta = e.meta; sh = new T.Texture(await createImageBitmap(new Blob([Uint8Array.from(atob(e.golge), (x) => x.charCodeAt(0))], { type: 'image/webp' }), { imageOrientation: 'flipY' })); sh.flipY = false; sh.needsUpdate = true; }
  else [g, meta, sh] = await Promise.all([ld.loadAsync(MODEL + car.id + '.glb', gl), fetch(MODEL + car.id + '.json').then((r) => r.json()), tl.loadAsync(MODEL + car.id + '-golge.webp')]);
  if (!meta.teker) throw new Error('teker bilgisi yok: ' + car.id);
  const kok = new T.Group(), mats = {}, boya = [], stop = [], teker = {}; kok.add(g.scene);
  g.scene.traverse((o) => { if (/^teker_/.test(o.name) && !o.isMesh) { o.rotation.order = 'YXZ'; teker[o.name.slice(6)] = { o, y0: o.position.y }; } });
  const tekMi = (o) => { for (let p = o; p; p = p.parent) if (/^teker_/.test(p.name)) return true; return false; }; for (const t of Object.values(teker)) { kok.attach(t.o); t.x0 = t.o.position.x; t.y0 = t.o.position.y; t.z0 = t.o.position.z; }
  const hs = new Hasar(hasarHazirla(kok, tekMi, meta, car.id, ince), kok, !ARKA.has(car.id)); hs.wh = teker; hs.isk.userData.isk = 1; yama(hs.isk.material, { ad: 'isk' }); hasarYama(hs.isk.material, hs.u, false);
  kok.traverse((o) => {
    if (!o.isMesh || o.userData.isk) return; const tk = tekMi(o); if (tk && o.geometry.attributes._aod) o.geometry.setAttribute('_ao', o.geometry.attributes._aod);
    const src = o.material, rol = src.name.replace(/\.\d+$/, ''); let m;
    if (rol === 'paint' || rol === 'atlas') { m = paintMaterial(rol === 'atlas'); m.userData.u.uFlake.value = car.flake ?? 0.6; boya.push(m); if (rol === 'atlas') { m.map = src.map; m.roughnessMap = m.metalnessMap = src.metalnessMap; } }
    else if (rol === 'livery') { m = make.livery(); m.map = src.map; m.color.copy(src.color); }
    else if (make[rol]) m = src.normalMap ? make[rol](car) : mats[rol + tk] ?? (mats[rol + tk] = make[rol](car));
    else { m = withAO(tk ? (mats['t' + src.uuid] ??= Object.assign(src.clone(), { userData: {} })) : src, car.id === 'mx5' && rol === 'keep:material' ? maviCam : undefined); const k = car.keep?.[rol.slice(5)]; if (k) { if (k.boost) m.color.multiplyScalar(k.boost); if (k.color) m.color.set(k.color); if (k.roughness != null) m.roughness = k.roughness; if (k.metalness != null) m.metalness = k.metalness; } }
    if (src.normalMap) { m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); }
    if (!m.userData.yamali) { m.userData.yamali = 1; parlak(m); if (!tk) hasarYama(m, hs.u, /^(paint|livery|atlas|keep|white|chrome|plate)/.test(rol)); if (rol === 'red' || rol === 'redglass') stop.push(m); }
    for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
    o.material = m; if (!tk) o.customDepthMaterial = hs.golge; o.castShadow = !m.transparent; o.receiveShadow = true; if (m.transparent) o.renderOrder = rol === 'glass' ? 13 : 12; o.frustumCulled = false; o.matrixAutoUpdate = true;
  });
  const [w, h, l] = meta.size, p = 2 * meta.pad, tb = new T.Mesh(new T.PlaneGeometry(w + p, l + p).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0, alphaMap: sh, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); tb.renderOrder = 4;
  { const k = ['on_sol', 'on_sag', 'arka_sol', 'arka_sag'].map((a) => meta.teker[a]), u = { uTk: { value: k.map((t) => new T.Vector4(t.m[0], t.m[2], t.g * 0.55, t.r * 0.42)) } }; tb.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTb=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTb; uniform vec4 uTk[4];').replace('#include <alphamap_fragment>', 'float gk=pow(texture2D(alphaMap,vAlphaMapUv).g,.52); for(int i=0;i<4;i++){ vec2 q=(vTb-uTk[i].xy)/uTk[i].zw; gk=max(gk,.97*exp(-max(0.,dot(q,q)-.55)*.95)); } diffuseColor.a*=gk;'); }; } // taban gölgesi: gövde altı yumuşak, tekerlek temas yerinde koyu
  for (const m of stop) m.userData.e0 = m.emissiveIntensity;
  return { hs, kok, taban: tb, meta, boya, stop, teker, car, boyat(i) { car.pick = i; if (car.colors[i]) for (const m of boya) m.userData.u.uPaint.value.set(car.colors[i]); }, at() { hs.at(); kok.traverse((o) => { o.geometry?.dispose(); if (o.material) { for (const v of Object.values(o.material)) if (v?.isTexture) v.dispose(); o.material.dispose(); } }); tb.geometry.dispose(); tb.material.dispose(); sh.dispose(); } };
}
