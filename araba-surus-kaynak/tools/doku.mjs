// KTX2 kaynak dokuları (Poly Haven, CC0) şerit webp'ye paketler: a = renk, b = normal.xy + yükseklik
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { execSync } from 'child_process';
const rq = createRequire(process.env.HOME + '/w/arac/'), sharp = rq('sharp'), TD = process.env.HOME + '/w/arac/node_modules/three/examples/jsm/libs/basis/';
const src = fs.readFileSync(TD + 'basis_transcoder.js', 'utf8'); const mod = { exports: {} }; new Function('module', 'exports', 'require', '__dirname', '__filename', src)(mod, mod.exports, rq, TD, TD + 'basis_transcoder.js');
const B = await mod.exports({ wasmBinary: fs.readFileSync(TD + 'basis_transcoder.wasm') }); B.initializeBasis();
const REPO = '/home/claude/papyszoo/cc0-public-domain-textures', P = 'packs/polyhaven-textures/textures';
export const setler = {
  zemin: ['coast_sand_01', 'forrest_ground_01', 'withered_grass', 'marble_cliff_01', 'dry_river_pebbles', 'gravel_ground_01', 'forest_leaves_02', 'brown_mud_leaves_01', 'mossy_rock', 'rock_face_03'],
  yol: ['clean_asphalt', 'asphalt_02', 'cobblestone_floor_08'],
  duvar: ['medieval_wall_01', 'rustic_stone_wall', 'yellow_plaster', 'old_stone_wall', 'castle_wall_slates', 'plastered_wall_04', 'clay_roof_tiles_02', 'clay_roof_tiles', 'wood_shutter', 'concrete_wall_008'],
  kabuk: ['pine_bark', 'bark_brown_02'],
};
const need = [...new Set(Object.values(setler).flat())].flatMap((n) => ['albedo', 'normal', 'height'].map((k) => `${P}/${n}/${n}_${k}.ktx2`)).filter((f) => !fs.existsSync(REPO + '/' + f));
if (need.length) execSync(`git checkout HEAD -- ${need.join(' ')}`, { cwd: REPO, stdio: 'ignore' });
function coz(f) { const k = new B.KTX2File(new Uint8Array(fs.readFileSync(f))); if (!k.isValid()) throw new Error(f); k.startTranscoding(); const w = k.getWidth(), h = k.getHeight(), o = new Uint8Array(k.getImageTranscodedSizeInBytes(0, 0, 0, 13)); if (!k.transcodeImage(o, 0, 0, 0, 13, 0, -1, -1)) throw new Error('coz ' + f); k.close(); k.delete(); return { w, h, o }; }
const S = 512; fs.mkdirSync('public/doku', { recursive: true });
for (const [ad, L] of Object.entries(setler)) {
  const a = Buffer.alloc(S * S * 3 * L.length), b = Buffer.alloc(a.length), ort = [];
  for (const [i, n] of L.entries()) { const im = async (k) => { const { w, h, o } = coz(`${REPO}/${P}/${n}/${n}_${k}.ktx2`); return sharp(Buffer.from(o), { raw: { width: w, height: h, channels: 4 } }).removeAlpha().resize(S, S, { fit: 'fill' }).raw().toBuffer(); };
    const [c, m, h] = [await im('albedo'), await im('normal'), await im('height')]; let mn = 255, mx = 0; for (let q = 0; q < S * S; q++) { mn = Math.min(mn, h[3 * q]); mx = Math.max(mx, h[3 * q]); }
    c.copy(a, i * S * S * 3); const t = [0, 0, 0]; for (let q = 0; q < S * S; q++) { const z = (i * S * S + q) * 3; b[z] = m[3 * q]; b[z + 1] = m[3 * q + 1]; b[z + 2] = ((h[3 * q] - mn) / Math.max(1, mx - mn)) * 255; for (let e = 0; e < 3; e++) t[e] += c[3 * q + e]; } ort.push(n + ' ' + t.map((x) => (x / S / S) | 0).join(',')); }
  await sharp(a, { raw: { width: S, height: S * L.length, channels: 3 } }).webp({ quality: 84 }).toFile(`public/doku/${ad}-a.webp`); await sharp(b, { raw: { width: S, height: S * L.length, channels: 3 } }).webp({ quality: 88 }).toFile(`public/doku/${ad}-b.webp`);
  console.log(ad, ort.join(' | '), fs.statSync(`public/doku/${ad}-a.webp`).size >> 10, fs.statSync(`public/doku/${ad}-b.webp`).size >> 10, 'KB');
}
