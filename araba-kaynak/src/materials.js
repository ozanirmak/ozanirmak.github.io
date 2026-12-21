import * as T from 'three';

// Tüm malzemeler köşe başına hesaplanmış gölgeyi (_ao) kullanır: köşelerde ışık da yansıma da kısılır.
const aoVert = (s) => s.replace('#include <common>', '#include <common>\nattribute float _ao; varying float vAo; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=_ao; vObj=(modelMatrix*vec4(position,1.)).xyz;');
const aoFrag = `
  float occ = clamp(vAo, 0., 1.);
  reflectedLight.indirectDiffuse *= occ;
  reflectedLight.directDiffuse *= mix(1., occ, .6);
  float so = clamp(pow(occ + .15, 1.6), 0., 1.);
  reflectedLight.indirectSpecular *= so; reflectedLight.directSpecular *= so;
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= so;
  #endif
`;
export function withAO(m, extra) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = aoVert(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo; varying vec3 vObj;').replace('#include <aomap_fragment>', aoFrag);
    extra?.(s);
  };
  m.customProgramCacheKey = () => (extra ? extra.key : 'ao');
  return m;
}

// Metalik boya: hücre hücre yönü değişen pul katmanı + bakış açısına göre koyulaşan taban, üstünde vernik.
export function paintMaterial(atlas) {
  const u = { uPaint: { value: new T.Color() }, uFlake: { value: 0.5 } };
  const extra = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uPaint; uniform float uFlake; float gMask = 1.;
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
vec3 flakes(vec3 p, float size){ vec3 q=p/size, i=floor(q), f=fract(q), n=vec3(0.); float d=9.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),h=h3(i+g+100.),r=g+h-f; float e=dot(r,r); if(e<d){d=e;n=h3(i+g+57.)*2.-1.;} } return n; }`)
      .replace('#include <map_fragment>', atlas
        ? `vec4 tx = texture2D( map, vMapUv ); gMask = tx.a; float lum = clamp(dot(tx.rgb,vec3(.2,.7,.1))/.034,.35,1.15);
           diffuseColor.rgb = mix(tx.rgb, uPaint*lum, gMask);`
        : 'diffuseColor.rgb = uPaint;')
      .replace('#include <roughnessmap_fragment>', atlas
        ? 'float roughnessFactor = mix(clamp(texture2D(roughnessMap,vRoughnessMapUv).g,.06,1.), roughness, gMask);'
        : 'float roughnessFactor = roughness;')
      .replace('#include <metalnessmap_fragment>', atlas
        ? 'float metalnessFactor = mix(texture2D(metalnessMap,vMetalnessMapUv).b, metalness, gMask);'
        : 'float metalnessFactor = metalness;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float w = length(fwidth(vObj)); vec3 V = normalize(vViewPosition); float nv = clamp(dot(normal,V),0.,1.);
          float a = uFlake*gMask; float near = 1.-smoothstep(.0012,.006,w);
          vec3 f1 = flakes(vObj,.0024), f2 = flakes(vObj+7.,.0055);
          vec3 pert = f1*.16*near + f2*.05*(1.-smoothstep(.004,.014,w));
          normal = normalize(normal + pert*a);
          float edge = pow(1.-nv,2.2);
          diffuseColor.rgb *= mix(1., mix(1.02,.34,edge), .35+.65*a);
          diffuseColor.rgb *= 1. + (f1.x*.22*near)*a; }`)
      .replace('#include <clearcoat_normal_fragment_maps>', '')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= gMask;');
  };
  extra.key = 'paint' + !!atlas;
  const m = withAO(new T.MeshPhysicalMaterial({ metalness: 0.55, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03, side: T.DoubleSide }), extra);
  m.userData.u = u;
  return m;
}

const std = (o) => withAO(new T.MeshStandardMaterial({ side: T.DoubleSide, ...o }));
const phys = (o) => withAO(new T.MeshPhysicalMaterial({ side: T.DoubleSide, ...o }));
export const make = {
  livery: () => phys({ metalness: 0.15, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04 }),
  chrome: () => std({ color: '#d6d8da', metalness: 1, roughness: 0.07 }),
  steel: () => std({ color: '#8d8f91', metalness: 1, roughness: 0.38 }),
  rim: () => std({ color: '#c3c6c9', metalness: 0.9, roughness: 0.26 }),
  rimdark: () => std({ color: '#3a3c3f', metalness: 0.8, roughness: 0.3 }),
  mirror: () => std({ color: '#e8eaec', metalness: 1, roughness: 0.02 }),
  rubber: () => std({ color: '#17181a', metalness: 0, roughness: 0.78 }),
  black: () => std({ color: '#141517', metalness: 0, roughness: 0.42 }),
  dark: () => std({ color: '#0e0f10', metalness: 0, roughness: 0.85 }),
  gloss: () => phys({ color: '#08090a', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }),
  white: () => phys({ color: '#e9e3d3', roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.04 }),
  plate: () => std({ color: '#e4e4e0', roughness: 0.5 }),
  interior: (c) => std({ color: c.interior || '#4a443c', roughness: 0.8 }),
  leather: (c) => std({ color: c.leather || '#1b1a19', roughness: 0.5 }),
  lamp: () => phys({ color: '#c9cdd0', metalness: 0.4, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 }),
  bulb: () => std({ color: '#ffffff', emissive: '#fff4dc', emissiveIntensity: 0.25, roughness: 0.4 }),
  red: () => phys({ color: '#9c0a0a', roughness: 0.12, clearcoat: 1, emissive: '#5a0000', emissiveIntensity: 0.35 }),
  caliper: () => std({ color: '#a51212', roughness: 0.35, metalness: 0.2 }),
  amber: () => phys({ color: '#d9660a', roughness: 0.15, clearcoat: 1, emissive: '#7a2c00', emissiveIntensity: 0.3 }),
  glassdark: () => phys({ color: '#07090a', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }),
  glass: () => std({ color: '#0b1012', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false, envMapIntensity: 1.35 }),
  redglass: () => std({ color: '#a50808', roughness: 0.05, transparent: true, opacity: 0.72, depthWrite: false, emissive: '#400000' }),
  lens: () => std({ color: '#dfe6e8', roughness: 0.04, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.3 }),
};
