// Araç seçme ekranının beyaz stüdyosu: vitrin sayfasıyla aynı ışık, malzeme ve alan derinliği. Sürüş sahnesiyle aynı çizici kullanılır.
import * as T from 'three'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { make, paintMaterial, withAO } from '@vitrin/materials.js'; import { DofRenderer } from '@vitrin/dof.js'; import { studioEnv } from '@vitrin/studio.js';
const ld = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register((p) => { p.textureLoader = new T.TextureLoader(p.options.manager); return { name: 'img' }; }), tl = new T.TextureLoader();
export const ZEMIN = '#f5f5f3';
// Vitrindeki yükleyicinin aynısı: modelin rol adları malzemelere çevrilir
export async function vitrinAraba(car, ilerle) {
  const gl = (e) => e.total && ilerle?.(e.loaded / e.total); let g, meta, sh;
  if (PAKET) { g = await ld.loadAsync(MODEL + car.id + '.glb', gl); const e = g.parser.json.extras; meta = e.meta; sh = new T.Texture(await createImageBitmap(new Blob([Uint8Array.from(atob(e.golge), (x) => x.charCodeAt(0))], { type: 'image/webp' }), { imageOrientation: 'flipY' })); sh.flipY = false; sh.needsUpdate = true; }
  else [g, meta, sh] = await Promise.all([ld.loadAsync(MODEL + car.id + '.glb', gl), fetch(MODEL + car.id + '.json').then((r) => r.json()), tl.loadAsync(MODEL + car.id + '-golge.webp')]);
  const kok = new T.Group(), mats = {}, boya = []; kok.add(g.scene);
  g.scene.traverse((o) => { if (!o.isMesh) return; const src = o.material, rol = src.name; let m;
    if (rol === 'paint' || rol === 'atlas') { m = paintMaterial(rol === 'atlas'); m.userData.u.uFlake.value = car.flake ?? 0.6; boya.push(m); if (rol === 'atlas') { m.map = src.map; m.roughnessMap = m.metalnessMap = src.metalnessMap; } }
    else if (rol === 'livery') { m = make.livery(); m.map = src.map; m.color.copy(src.color); }
    else if (make[rol]) m = src.normalMap ? make[rol](car) : (mats[rol] ??= make[rol](car));
    else { m = withAO(src); const k = car.keep?.[rol.slice(5)]; if (k) { if (k.boost) m.color.multiplyScalar(k.boost); if (k.color) m.color.set(k.color); if (k.roughness != null) m.roughness = k.roughness; if (k.metalness != null) m.metalness = k.metalness; } }
    if (src.normalMap) { m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); } for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8; o.material = m; if (m.transparent) o.renderOrder = rol === 'glass' ? 3 : 2; });
  const [w, , l] = meta.size, p = 2 * meta.pad, tb = new T.Mesh(new T.PlaneGeometry(w + p, l + p).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0b0c0e', alphaMap: sh, transparent: true, opacity: 0.82 })); tb.position.y = 0.001; tb.renderOrder = -1; kok.add(tb);
  return { kok, car, size: meta.size, boyat(i) { if (car.colors[i]) for (const m of boya) m.userData.u.uPaint.value.set(car.colors[i]); }, at() { kok.traverse((o) => { o.geometry?.dispose(); if (o.material) { for (const v of Object.values(o.material)) if (v?.isTexture) v.dispose(); o.material.dispose(); } }); } };
}
const ON = new T.Vector3(0.8, 0.36, 1).normalize();
export class Studyo {
  constructor(re, el, dof) { this.re = re; this.sc = new T.Scene(); this.sc.environment = studioEnv(re); const k = new T.DirectionalLight('#fff', 0.7); k.position.set(4, 9, 5); this.sc.add(k); this.cam = new T.PerspectiveCamera(17, 1, 4, 60); this.dof = new DofRenderer(re, ZEMIN); const u = this.dof.u; u.on.value = dof; u.range.value = 1.6; u.maxBlur.value = 5; u.spread.value = 2.4; u.samples.value = 20;
    this.ctl = new OrbitControls(this.cam, el); Object.assign(this.ctl, { enableDamping: true, dampingFactor: 0.06, enablePan: false, minPolarAngle: 0.15, maxPolarAngle: Math.PI / 2 - 0.02, rotateSpeed: 0.6, autoRotateSpeed: 0.7 }); this.kir = 3; this.ctl.addEventListener('change', () => (this.kir = 3)); this.ar = null; this.no = 0; this.ist = null; this.alan = [0, 0]; }
  // Son istenen araba gösterilir, önceki araba yenisi hazır olana kadar durur. Dönüş: gösterildi mi
  async goster(car, ilerle) { this.ist = car; if (this.ar?.car === car) return true; const no = ++this.no; const y = await vitrinAraba(car, (o) => no === this.no && ilerle?.(o)); if (no !== this.no || this.kapali) { y.at(); return false; } const ilk = !this.ar; if (this.ar) { this.sc.remove(this.ar.kok); this.ar.at(); } this.ar = y; y.boyat(car.pick ?? 0); this.sc.add(y.kok); this.cerceve(ilk); return true; }
  boyat(i) { this.ar?.boyat(i); this.kir = 3; }
  // alan: üstten ve alttan arayüzün kapladığı pay (0-1)
  boyut(W, H, px, alan) { this.W = W; this.H = H; this.px = px; this.alan = alan; const d = this.dof; d.setSize(W, H, 1); d.u.px.value = px; this.cam.aspect = W / H; this.cerceve(false); }
  cerceve(ilk) { this.kir = 3; if (!this.ar || !this.W) return; const { cam, ctl } = this, [w, h, l] = this.ar.size, a = this.W / this.H, [ust, alt] = this.alan, bos = Math.max(0.25, 1 - ust - alt), yari = Math.tan(T.MathUtils.degToRad(cam.fov / 2)), R = Math.hypot(w, l) / 2, d = Math.max((R * 1.06) / (yari * a), (R * 0.33 + h * 0.5) / (yari * bos)), y = ilk ? ON : cam.position.clone().sub(ctl.target).normalize(); ctl.target.set(0, h * 0.42, 0); ctl.minDistance = d * 0.4; ctl.maxDistance = d * 1.3; cam.near = d * 0.2; cam.far = d * 2.4; cam.position.copy(ctl.target).addScaledVector(y, d); cam.setViewOffset(this.W, this.H, 0, Math.round(((alt - ust) / 2) * this.H), this.W, this.H); cam.updateProjectionMatrix(); ctl.update(); }
  ciz(zorla) { this.ctl.update(); if (!this.ar || (this.kir <= 0 && !zorla)) return; this.kir--; this.dof.u.focus.value = this.cam.position.distanceTo(this.ctl.target) - this.ar.size[0] * 0.3; this.sc.updateMatrixWorld(); this.dof.render(this.sc, this.cam); }
  // Sürüşe geçerken ekran kartı belleğini boşalt
  kapat() { this.no++; if (this.ar) { this.sc.remove(this.ar.kok); this.ar.at(); this.ar = null; } this.dof.rt.dispose(); this.ctl.enabled = false; }
  ac() { this.ctl.enabled = true; this.kir = 3; }
}
