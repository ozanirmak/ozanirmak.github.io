// Bütün malzemelerin paylaştığı ışık, pus ve gölge katmanı.
import * as T from 'three';
import { L } from './dunya.js';
export const G = {
  uMaske: { value: null }, uGok: { value: null }, uSis: { value: new T.Vector4(0.0002, 0.004, 0, 0) }, uGun: { value: new T.Vector3(0, 1, 0) }, uGunRenk: { value: new T.Color() },
  uZaman: { value: 0 }, uMerkez: { value: new T.Vector3() }, uYakin: { value: 40 }, uRuzgar: { value: 1 }, uAraba: { value: new T.Vector3() },
};
export const sisGLSL = `
uniform samplerCube uGok; uniform vec4 uSis; uniform vec3 uGun, uGunRenk; uniform float uZaman;
vec3 havaEkle(vec3 c, vec3 wp){ vec3 v=wp-cameraPosition; float d=length(v); vec3 r=v/max(d,1e-3); float k=r.y*uSis.y;
  float yol=abs(k*d)>1e-3 ? (1.-exp(-d*k))/k : d; vec3 od=uSis.x*exp(-max(cameraPosition.y,0.)*uSis.y)*yol*vec3(.72,.94,1.3);
  vec3 s=textureLod(uGok, normalize(vec3(r.x,max(r.y,.015)+.02,r.z)), 4.5).rgb; return c*exp(-od)+s*(1.-exp(-od)); }`;
const parca = `
varying vec3 vWP; uniform sampler2D uMaske; uniform vec3 uMerkez; uniform float uYakin;
${sisGLSL}
vec4 maskeAl(){ return texture2D(uMaske, vWP.xz/${L.toFixed(1)}+.5); }
float uzakGolge(vec4 m){ float d=distance(vWP.xz,uMerkez.xz); return m.r*mix(1.,m.a,smoothstep(uYakin*.72,uYakin*.95,d)); }`;
const isik = T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= uzakGolgeD;');
if (isik === T.ShaderChunk.lights_fragment_begin) throw new Error('three ışık parçası değişmiş');
let no = 0;
// m: standart/fiziksel malzeme. o.v: köşe eki, o.f: parça eki (malzeme rengi vb.), o.u: ek uniform, o.ust: maskenin geçerli olduğu yükseklik payı
export function yama(m, o = {}) {
  const eski = m.onBeforeCompile, ek = m.customProgramCacheKey, k = o.ad ?? 'y' + no++;
  m.onBeforeCompile = (s, r) => {
    eski?.call(m, s, r); Object.assign(s.uniforms, G, o.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + (o.vb ?? '')).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q4=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        q4=instanceMatrix*q4;
      #endif
      vWP=(modelMatrix*q4).xyz; }`);
    if (o.v) s.vertexShader = o.v(s.vertexShader);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + parca + (o.fb ?? '')).replace('#include <lights_fragment_begin>', 'vec4 mk=maskeAl(); float uzakGolgeD=uzakGolge(mk); float gokA=mk.g;\n' + (o.isik ?? '') + isik)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=havaEkle(gl_FragColor.rgb,vWP);' + (o.son ?? ''));
    f = f.includes('#include <aomap_fragment>') ? f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=gokA; reflectedLight.indirectSpecular*=gokA;' + (o.ao ?? '')) : f.replace('vec3 totalDiffuse =', 'reflectedLight.indirectDiffuse*=gokA; reflectedLight.indirectSpecular*=mix(gokA,1.,.4);' + (o.ao ?? '') + '\nvec3 totalDiffuse =');
    if (o.f) f = o.f(f); s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => (ek?.call(m) ?? '') + '|' + k; return m;
}
// Şerit webp -> doku dizisi
export async function dizi(url, renk) {
  const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), S = b.width, n = b.height / S, c = new OffscreenCanvas(S, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0);
  const t = new T.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, S, b.height).data.buffer), S, S, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (renk) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; b.close(); return t;
}
export async function resim(url, renk) { const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new T.Texture(b); t.flipY = false; t.colorSpace = renk ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; }
