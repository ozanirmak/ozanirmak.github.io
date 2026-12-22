// Kaza testi alanı: düz pist, beton saha ve engeller. Saha x -157..-226, araç +z yönünde gider, engel yüzü z=60.
import { kis, yum, rng } from './gurultu.js';
export const YER = 12, SX = -190, SZ = 60;
export const kazaSahne = {
  id: 'test', ad: 'Kaza testi', tohum: 41, gen: 12, omuz: 1, basla: 60, sis: [0.00022, 0.004], ruzgar: 0.6, poz: 0.72, sicak: 0.5, sesOrtam: 'test', dikme: false, kaza: true, otKok: [0.12, 0.13, 0.05],
  hazirla(yol) { let a = 1e9, b = -1; for (let i = 0; i < yol.n; i++) if (yol.X[i] < -149 && yol.Z[i] > -215 && yol.Z[i] < 175) { a = Math.min(a, i); b = Math.max(b, i); } this.K = [a * yol.ds, b * yol.ds]; },
  duz(s, yn) { return yn > 0 && s > this.K[0] && s < this.K[1] ? 76 : 0; },
  asfalt() { return { kenar: 6, kenarOl: 2, kenarK: '.85' }; },
  zeminGLSL: `
      float g1=nk.b, g2=nk.a; vec3 ck,nk2; kat(1,w.xz,2.4,c1,n1); c1*=vec3(.5,.66,.32); kat(2,w.xz,3.1,ck,nk2); ck*=vec3(.66,.7,.46); float cim=smoothstep(.26,.46,g1*.75+g2*.25+(n1.b-nk2.b)*.22); zc=mix(ck,c1,cim); vec3 nn=mix(nk2,n1,cim); zh=mix(nk2.b,n1.b,cim); zn=vec3(nn.x-.5,0.,.5-nn.y)*1.5; zA*=mix(.68,1.,smoothstep(0.,.5,zh));`,
  otGLSL: `float sn=nk.b*.75+nk.a*.25; bool sa=w.x<-150.&&w.x>-228.&&w.z>-218.&&w.z<178.; if(yd>7.4+1.1*nk.a&&!sa&&egim<.3){ float cim=smoothstep(.28,.5,sn); bo=mix(.16,.34,cim)*step(fract(of.z*13.),.35+.6*cim); rk=mix(vec3(1.2,1.2,.75),vec3(.9,1.15,.6),cim*of.w); hc=8.+step(.5,fract(of.w*17.)); }`,
  bitki(d) { const r = rng(12), o = [], R = (a, b) => a + (b - a) * r(), y = {}; for (let z = -850; z < 850; z += 11) for (let x = -850; x < 850; x += 11) { const px = x + R(-5, 5), pz = z + R(-5, 5); d.yakin(px, pz, y); const u = Math.abs(y.yan), f = d.g.fbm(px * 0.006 + 3, pz * 0.006, 3), rr = Math.hypot(px / 260, pz / 470); if (u < 30 || (px < -140 && px > -262 && pz > -240 && pz < 200) || rr < 0.55) continue; const q = r(); if (rr > 1 ? f > -0.12 && q < 0.62 : f > 0.2 && q < 0.4) o.push({ t: f > 0.16 ? 'goknar' : q < 0.3 ? 'mese' : 'kestane', x: px, z: pz, s: R(0.65, 1.15), c: r() < 0.5 ? 0 : 1, d: r() * 6.283, k: R(-1, 1) }); } return o; },
  gunes: { az: 148, el: 43 }, hava: { pus: 1.1, bulut: 0.36, sirrus: 0.5, tohum: 3 },
  yol() { const o = []; for (let z = -250; z < 250; z += 25) o.push([-150, YER, z]); for (let i = 0; i < 18; i++) { const a = Math.PI * (1 - i / 18); o.push([150 * Math.cos(a), YER, 250 + 150 * Math.sin(a)]); } for (let z = 250; z > -250; z -= 25) o.push([150, YER, z]); for (let i = 0; i < 18; i++) { const a = -Math.PI * (i / 18); o.push([150 * Math.cos(a), YER, -250 + 150 * Math.sin(a)]); } return o; },
  arazi(x, z, o, g) { const rr = Math.hypot(x / 260, z / 470), sa = x < -145 && x > -240 && z > -235 && z < 195; const e = sa ? 0 : yum(20, 60, Math.abs(o.yan)); return YER - 0.22 + g.fbm(x * 0.012, z * 0.012, 4) * 3 * e * yum(0.9, 1.4, rr) + 78 * yum(1.15, 3.2, rr) * (0.55 + g.fbm(x * 0.0028 + 2, z * 0.0028, 4)); },
  sev: () => 5,
  yapi: async (...a) => (await import('./kaza-yapi.js')).kazaYapi(...a),
};
void kis;
