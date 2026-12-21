// Yeni model için ilk eşlemeyi önerir: malzeme adı, rengi ve saydamlığına bakıp rol seçer. Çıktı elle düzeltilir.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import * as T from 'three';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder });
const N = (s) => s.toLowerCase().replace(/[_.\-]+/g, ' ');
export function guess(m, paint) {
  const n = N(m.name), [r, g, b, a] = m.color, lum = 0.3 * r + 0.6 * g + 0.1 * b, clear = m.alpha !== 'OPAQUE' && a < 0.95, sat = Math.max(r, g, b) - Math.min(r, g, b);
  if (paint.includes(m.name)) return m.tex ? 'livery' : 'paint';
  if (/shadow|ground|floor|zemin|plane|backdrop|colli?[ds]/.test(n)) return 'drop';
  const light = /light|lamp|lens|far\b|optic|faro/.test(n), red = /red|tail|rear|stop|brake ?l|back/.test(n) || (r > 0.3 && g < 0.15 && b < 0.15), amb = /blink|orange|indicator|signal|turn|amber|pisca/.test(n) || (r > 0.5 && g > 0.12 && g < 0.55 && b < 0.12);
  if (m.tex && !clear) return 'keep';
  if (light || /glass|vidro|vitre|window|cam\b|windshield|clear/.test(n) || clear) {
    if (light || red || amb) { if (red && !/white|front|head/.test(n)) return clear ? 'redglass' : 'red'; if (amb) return 'amber'; if (light) return clear || /glass|lens/.test(n) ? 'lens' : 'lamp'; }
    return clear || m.trans ? 'glass' : /glass|vidro|window|cam\b|windshield/.test(n) ? 'glassdark' : 'glass';
  }
  if (/mirror|ayna/.test(n)) return 'mirror';
  if (/chrom|crom|hrom/.test(n)) return 'chrome';
  if (/tire|tyre|rubber|rezina|pneu|lastik/.test(n)) return 'rubber';
  if (/caliper/.test(n)) return 'caliper';
  if (/\brim|wheel|velg|jant|alloy|disk ?wheel/.test(n)) return lum < 0.05 ? 'rimdark' : 'rim';
  if (/leather|seat|sits|interior|dash|panel|carpet|cloth|fabric/.test(n)) return lum > 0.12 ? 'keep' : 'leather';
  if (/metal|steel|alum|exhaust|brake|disc|disk|silver/.test(n)) return /dark|black/.test(n) ? 'dark' : 'steel';
  if (/black|plast|trim|grill|bumper|under|dark/.test(n) && lum < 0.2) return /gloss|piano/.test(n) ? 'gloss' : 'black';
  if (red && lum < 0.3 && sat > 0.3) return 'red'; if (amb) return 'amber';
  if (m.metal > 0.7) return lum > 0.45 ? 'chrome' : lum > 0.08 ? 'steel' : 'black';
  if (lum < 0.035) return 'black';
  return 'keep';
}
export async function info(path) {
  const d = await io.read(path), M = new Map();
  for (const node of d.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue; const W = new T.Matrix4().fromArray(node.getWorldMatrix()), v = new T.Vector3(), e = [];
    for (const p of mesh.listPrimitives()) {
      if (p.getMode() !== 4) continue; const m = p.getMaterial(), k = m?.getName() ?? '';
      let o = M.get(k); if (!o) M.set(k, o = { name: k, color: m?.getBaseColorFactor() ?? [1, 1, 1, 1], alpha: m?.getAlphaMode() ?? 'OPAQUE', metal: m?.getMetallicFactor() ?? 0, rough: m?.getRoughnessFactor() ?? 1, tex: !!m?.getBaseColorTexture(), nrm: !!m?.getNormalTexture(), trans: !!m?.getExtension('KHR_materials_transmission'), tri: 0, box: new T.Box3() });
      const pa = p.getAttribute('POSITION'), n = pa.getCount(), st = Math.max(1, Math.floor(n / 4000)); for (let i = 0; i < n; i += st) o.box.expandByPoint(v.fromArray(pa.getElement(i, e)).applyMatrix4(W));
      o.tri += (p.getIndices()?.getCount() ?? n) / 3;
    }
  }
  return [...M.values()];
}
if (process.argv[1].endsWith('oto.mjs')) for (const f of process.argv.slice(2)) {
  const L = await info(f), all = new T.Box3(); L.forEach((m) => all.union(m.box)); const s = all.getSize(new T.Vector3()), P = (process.env.PAINT || '').split('|');
  console.log('##', f.split('/').pop(), s.toArray().map((x) => +x.toFixed(2)).join(' × '));
  for (const m of L.sort((a, b) => b.tri - a.tri)) { const c = m.box.getCenter(new T.Vector3()).sub(all.min).divide(s), z = m.box.getSize(new T.Vector3()).divide(s); console.log(' ', m.name.slice(0, 34).padEnd(34), guess(m, P).padEnd(9), Math.round(m.tri), m.color.map((x) => +x.toFixed(2)).join(','), m.alpha[0], 'm' + m.metal.toFixed(1), (m.tex ? 'T' : '') + (m.nrm ? 'N' : ''), 'k', c.toArray().map((x) => x.toFixed(2)).join(), 'b', z.toArray().map((x) => x.toFixed(2)).join()); }
}
