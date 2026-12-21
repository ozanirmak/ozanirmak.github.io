import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import GUI from 'three/addons/libs/lil-gui.module.min.js';
import { cars, groups, brandOf } from './cars.js';
import { make, paintMaterial, withAO } from './materials.js';
import { DofRenderer } from './dof.js';
import { studioEnv } from './studio.js';

const $ = (q) => document.querySelector(q), BASE = import.meta.env.BASE_URL + 'models/';
const phone = matchMedia('(max-width:760px)').matches;
let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('#c'), antialias: false, alpha: false, powerPreference: 'high-performance' }); }
catch (e) { document.body.innerHTML = '<p class="yok">Bu tarayıcıda 3D görüntü (WebGL) kapalı. Tarayıcı ayarlarından donanım hızlandırmayı aç ya da başka bir tarayıcı dene.</p>'; throw e; }
renderer.autoClear = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(17, 1, 4, 60);
scene.environment = studioEnv(renderer);
const key = new T.DirectionalLight('#fff', 0.7); key.position.set(4, 9, 5); scene.add(key);
const dof = new DofRenderer(renderer, '#e5e5e5');
const ctl = new OrbitControls(cam, renderer.domElement);
Object.assign(ctl, { enableDamping: true, dampingFactor: 0.06, enablePan: false, minPolarAngle: 0.15, maxPolarAngle: Math.PI / 2 - 0.02, rotateSpeed: 0.6 });

let dirty = 3; const touch = () => (dirty = 3);
ctl.addEventListener('change', touch);

// --- Araba yükleme: yalnız seçilen araba iner, son üçü bellekte kalır
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register((p) => { p.textureLoader = new T.TextureLoader(p.options.manager); return { name: 'img' }; }), cache = new Map(), texL = new T.TextureLoader();
let cur = null, want = null;
const bar = $('#load');
async function load(car) {
  if (cache.has(car.id)) { const c = cache.get(car.id); cache.delete(car.id); cache.set(car.id, c); return c; }
  const [g, meta, sh] = await Promise.all([
    loader.loadAsync(BASE + car.id + '.glb', (e) => { if (want === car && e.total) bar.firstElementChild.style.width = (100 * e.loaded) / e.total + '%'; }),
    fetch(BASE + car.id + '.json').then((r) => r.json()), texL.loadAsync(BASE + car.id + '-golge.webp')]);
  const root = new T.Group(), mats = {}; root.add(g.scene); root.userData = { size: meta.size, paints: [] };
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.material, role = src.name; let m;
    if (role === 'paint' || role === 'atlas') {
      m = paintMaterial(role === 'atlas'); m.userData.u.uFlake.value = car.flake ?? 0.6; root.userData.paints.push(m);
      if (role === 'atlas') { m.map = src.map; m.roughnessMap = m.metalnessMap = src.metalnessMap; }
      if (src.normalMap) { m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); }
    } else if (role === 'livery') {
      m = make.livery(); m.map = src.map; m.color.copy(src.color); if (src.normalMap) { m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); }
    } else if (make[role]) {
      m = src.normalMap ? make[role](car) : (mats[role] ??= make[role](car));
      if (src.normalMap) { m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); }
    } else {
      m = withAO(src); const k = car.keep?.[role.slice(5)]; if (k) { if (k.boost) m.color.multiplyScalar(k.boost); if (k.color) m.color.set(k.color); if (k.roughness != null) m.roughness = k.roughness; if (k.metalness != null) m.metalness = k.metalness; }
    }
    for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
    o.material = m; if (m.transparent) o.renderOrder = role === 'glass' ? 3 : 2;
  });
  const [w, , l] = meta.size, p = 2 * meta.pad;
  const floor = new T.Mesh(new T.PlaneGeometry(w + p, l + p).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0b0c0e', alphaMap: sh, transparent: true, opacity: 0.82 }));
  floor.position.y = 0.001; floor.renderOrder = -1; root.add(floor);
  cache.set(car.id, root);
  if (cache.size > 3) { const [k, old] = cache.entries().next().value; cache.delete(k); old.traverse((o) => { o.geometry?.dispose(); if (o.material) { for (const v of Object.values(o.material)) v?.isTexture && v !== scene.environment && v.dispose(); o.material.dispose(); } }); }
  return root;
}

const UP = new T.Vector3(0, 1, 0), dir0 = new T.Vector3(0.66, 0.5, 1).normalize();
function frame(reset) {
  if (!cur) return;
  const [w, h, l] = cur.userData.size, a = innerWidth / innerHeight, half = Math.tan(T.MathUtils.degToRad(cam.fov / 2));
  const R = Math.hypot(w, l) / 2, fit = Math.max((R * 1.12) / (half * a), (R * 0.86 + h * 0.4) / half * (a > 1 ? 1.22 : 1));
  const d = fit * (a > 1 ? 1.02 : 1.0), k = reset ? dir0 : cam.position.clone().sub(ctl.target).normalize();
  ctl.target.set(0, h * (a > 1 ? 0.34 : 0.3), 0); ctl.minDistance = d * 0.32; ctl.maxDistance = d * 1.35; cam.near = d * 0.2; cam.far = d * 2.4;
  cam.position.copy(ctl.target).addScaledVector(k, d); cam.updateProjectionMatrix(); ctl.update(); focusNow = true; touch();
}
let focusNow = true;

async function show(car, push = true) {
  want = car; bar.className = 'on'; bar.firstElementChild.style.width = '4%';
  ui(car); if (push) history.replaceState(null, '', '#' + car.id);
  let root; try { root = await load(car); } catch (e) { console.error(e); if (want === car) { bar.className = 'on err'; bar.firstElementChild.textContent = 'Model yüklenemedi. Sayfayı yenile.'; } return; }
  if (want !== car) return;
  const first = !cur; if (cur) scene.remove(cur); cur = root; scene.add(cur); setColor(car, car.pick ?? 0);
  bar.className = ''; frame(first); document.body.dataset.ready = car.id;
}
function setColor(car, i) {
  car.pick = i; for (const m of cur?.userData.paints ?? []) m.userData.u.uPaint.value.set(car.colors[i]);
  [...$('#colors').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); touch();
}

// --- Arayüz
let tab = null;
function ui(car) {
  $('#name').textContent = car.name; $('#sub').textContent = car.sub; document.title = car.name + ' · Araba Vitrini';
  $('#colors').replaceChildren(...car.colors.map((c, i) => { const b = document.createElement('button'); b.innerHTML = '<i></i>'; b.style.setProperty('--k', c); b.setAttribute('aria-label', 'Renk ' + (i + 1)); b.setAttribute('aria-pressed', i === (car.pick ?? 0)); b.onclick = () => setColor(car, i); return b; }));
  $('#colors').hidden = !car.colors.length;
  if (tab !== car.group) {
    tab = car.group;
    $('#list').replaceChildren(...cars.filter((c) => c.group === tab).map((c) => { const b = document.createElement('button'); b.textContent = c.short || c.name; b.dataset.id = c.id; b.onclick = () => show(c); return b; }));
    [...$('#tabs').children].forEach((b) => b.setAttribute('aria-selected', b.dataset.g === tab));
  }
  for (const b of $('#list').children) { const on = b.dataset.id === car.id; b.setAttribute('aria-current', on); if (on) $('#list').scrollTo({ left: b.offsetLeft - $('#list').offsetLeft - $('#list').clientWidth / 2 + b.clientWidth / 2 }); }
}
$('#tabs').append(...Object.entries(groups).map(([g, label]) => { const b = document.createElement('button'); b.textContent = label; b.dataset.g = g; b.role = 'tab'; b.onclick = () => tab !== g && show(cars.find((c) => c.group === g)); return b; }));
const step = (n) => show(cars[(cars.indexOf(want) + n + cars.length) % cars.length]);
$('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
addEventListener('keydown', (e) => { if (e.target.closest?.('.lil-gui,dialog')) return; if (e.key === '/' ) { e.preventDefault(); $('#find').click(); } if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });

// --- Arama: metin ve marka birlikte süzer, ikisi de boşsa bütün arabalar
const flat = (t) => t.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[-–]/g, ' ');
const byName = [...cars].sort((a, b) => a.name.localeCompare(b.name, 'tr')), brands = [...new Set(byName.map(brandOf))].sort((a, b) => a.localeCompare(b, 'tr'));
let brand = '';
function hits() {
  const w = flat($('#q').value).split(/\s+/).filter(Boolean), L = byName.filter((c) => (!brand || brandOf(c) === brand) && w.every((x) => flat(brandOf(c) + ' ' + c.name + ' ' + c.sub + ' ' + groups[c.group]).includes(x)));
  $('#count').textContent = L.length ? L.length + ' araba' : 'Bu aramaya uyan araba yok.';
  $('#hits').replaceChildren(...L.map((c) => { const b = document.createElement('button'), n = document.createElement('b'), i = document.createElement('span'); n.textContent = c.name; i.textContent = c.sub; b.append(n, i); if (c === want) b.setAttribute('aria-current', 'true'); b.onclick = () => { $('#pick').close(); show(c); }; return b; }));
  for (const b of $('#brands').children) b.setAttribute('aria-pressed', b.dataset.b === brand);
}
$('#brands').append(...['', ...brands].map((x) => { const b = document.createElement('button'); b.textContent = x || 'Hepsi'; b.dataset.b = x; b.onclick = () => { brand = brand === x ? '' : x; hits(); $('#hits').scrollTop = 0; }; return b; }));
$('#q').oninput = hits; $('#shut').onclick = () => $('#pick').close();
$('#q').onkeydown = (e) => { if (e.key === 'Enter') $('#hits').firstElementChild?.click(); };
$('#pick').onclick = (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); };
$('#find').onclick = () => { $('#q').value = ''; brand = ''; hits(); $('#pick').showModal(); if (!phone) $('#q').focus(); };
$('#credits ul').append(...cars.map((c) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = c.credit.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = c.credit.title; const l = document.createElement('a'); l.href = 'https://creativecommons.org/licenses/by/4.0/'; l.target = '_blank'; l.rel = 'noopener'; l.textContent = c.credit.license; li.append(c.name + ': ', a, ', ' + c.credit.by + ', ', l, c.credit.note ? '. ' + c.credit.note : ''); return li; }));
$('#info').onclick = () => $('#credits').showModal();

const u = dof.u, P = { on: true, auto: true, focus: 25, range: 1.3, debug: false, blur: 8, spread: 2, samples: phone ? 14 : 24, spin: false };
const gui = new GUI({ title: 'Ayarlar' });
gui.add(P, 'on').name('Alan derinliği');
const f = gui.addFolder('Odak');
f.add(P, 'auto').name('Otomatik odak');
f.add(P, 'focus', 5, 40, 0.05).name('Odak mesafesi').listen();
f.add(P, 'range', 0, 3, 0.05).name('Odak aralığı');
f.add(P, 'debug').name('Odağı göster');
f.add(P, 'blur', 0, 20, 0.5).name('En çok bulanıklık');
f.add(P, 'spread', 0.2, 4, 0.1).name('Yayılma');
f.add(P, 'samples', 6, 60, 1).name('Örnek sayısı');
gui.add(P, 'spin').name('Kendi dönsün').onChange((v) => { ctl.autoRotate = v; ctl.autoRotateSpeed = 0.8; });
gui.onChange(() => { u.on.value = P.on; u.range.value = P.range; u.debug.value = P.debug; u.maxBlur.value = P.blur; u.spread.value = P.spread; u.samples.value = P.samples; touch(); });
if (phone || innerHeight < 560) gui.close();
Object.assign(u.on, { value: P.on }); u.range.value = P.range; u.maxBlur.value = P.blur; u.spread.value = P.spread; u.samples.value = P.samples;

function size() { const d = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(d); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; dof.setSize(innerWidth, innerHeight, d); frame(false); }
addEventListener('resize', size); size();

// Otomatik odak: ekranın ortasındaki noktaya uzaklık, aracın kutusundan hesaplanır
const ray = new T.Ray(), b3 = new T.Box3(), hit = new T.Vector3();
function autofocus() {
  const [w, h, l] = cur.userData.size; b3.min.set(-w * 0.42, 0, -l * 0.44); b3.max.set(w * 0.42, h * 0.72, l * 0.44);
  ray.origin.copy(cam.position); ray.direction.copy(ctl.target).sub(cam.position).normalize();
  const d = ray.intersectBox(b3, hit) ? hit.distanceTo(cam.position) + 0.15 : cam.position.distanceTo(ctl.target);
  if (focusNow || Math.abs(d - P.focus) < 0.02) { P.focus = d; focusNow = false; } else { P.focus += (d - P.focus) * 0.15; touch(); }
  P.focus = +P.focus.toFixed(3);
}
function tick() {
  requestAnimationFrame(tick); ctl.update(); if (!cur || dirty <= 0) return; dirty--;
  if (P.auto) autofocus(); u.focus.value = P.focus; dof.render(scene, cam);
}
tick();
const go = () => show(cars.find((c) => '#' + c.id === decodeURIComponent(location.hash)) || cars[0], false);
addEventListener('hashchange', go); go();
window.__v = { cam, ctl, P, touch, frame, show, cars, scene, get dirty() { return dirty; } };
