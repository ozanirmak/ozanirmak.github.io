// Sahne tanımları: yol çizgisi, arazi biçimi, güneş ve hava. Araç, ışık ve kontroller hepsinde ortak.
import { kis, yum, kar, rng } from './gurultu.js';
const koyYapi = async (...a) => (await import('./koy.js')).koyYapi(...a);
const ormanYapi = async (...a) => (await import('./orman.js')).ormanYapi(...a);
const TAU = Math.PI * 2; import { kazaSahne } from './kaza-sahne.js';
export const sahneler = [
  {
    id: 'deniz', ad: 'Deniz kenarı', tohum: 7, gen: 7.4, omuz: 1.3, deniz: true,
    yerRenk: '#1b3a45',
    // katmanlar: 0 kum 1 çimen 2 kuru toprak 3 kireçtaşı 4 çakıl 5 yol kenarı
    zeminGLSL: `
      float g1=nk.b, g2=nk.a; vec3 ck,nk2; kat(1,w.xz,2.4,c1,n1); c1*=vec3(.52,.6,.36); kat(2,w.xz,3.1,ck,nk2); ck*=vec3(.74,.71,.56); float cim=smoothstep(.33,.56,g1*.75+g2*.25+(n1.b-nk2.b)*.22); zc=mix(ck,c1,cim); vec3 nn=mix(nk2,n1,cim); zh=mix(nk2.b,n1.b,cim); zn=vec3(nn.x-.5,0.,nn.y*-1.+.5)*1.5;
      float kiyi=(1.-smoothstep(2.3,3.6,w.y+(g2-.5)*1.6+(zh-.5)*.7))*(1.-smoothstep(.16,.34,egim)); if(kiyi>.01){ kat(0,w.xz,3.4,c1,n1); c1*=vec3(1.62,1.55,1.42); float cak=smoothstep(.55,.75,g2+(n1.b-.5)*.3)*(1.-smoothstep(.7,1.9,w.y))*.8; if(cak>.02){ kat(4,w.xz,1.9,ck,nk2); c1=mix(c1,ck*1.35,cak); n1=mix(n1,nk2,cak); } zc=mix(zc,c1,kiyi); zn=mix(zn,vec3(n1.x-.5,0.,.5-n1.y)*1.3,kiyi); }
      float kaya=smoothstep(.17,.3,egim+(g2-.5)*.12-(zh-.5)*.1); if(kaya>.01){ vec3 cy,ny; yan(3,w,gn,7.5,cy,ny); cy=mix(cy,vec3(zl(cy)),.55)*vec3(.92,.88,.8); vec3 ds=vec3(ny.x-.5,ny.y-.5,ny.x-.5)*1.7; zc=mix(zc,cy,kaya); zn=mix(zn,ds,kaya); zA=mix(1.,.45+.75*ny.b,kaya); }
      float ke=(1.-smoothstep(.4,3.6,yd-YK-(zh-.5)*1.6-g2*2.)); if(ke>.01){ kat(5,w.xz,2.2,c1,n1); zc=mix(zc,c1*.8,ke); zn=mix(zn,vec3(n1.x-.5,0.,.5-n1.y)*1.3,ke); zh=mix(zh,n1.b,ke); }
      float isl=(1.-smoothstep(.12,.62,w.y+.12*sin(uZaman*.55+w.x*.045+sin(w.z*.06)*1.5))); zc*=mix(1.,.46,isl); zR=mix(.95,.22,isl*(1.-smoothstep(.1,.4,egim))); zA*=mix(.7,1.,smoothstep(0.,.5,zh));`.replace('YK', '4.9'),
    otGLSL: `float sn=nk.b*.75+nk.a*.25; if(yd>5.0+1.1*nk.a&&w.y>2.6&&egim<.3){ float cim=smoothstep(.36,.6,sn); bo=mix(.34,.62,cim)*step(fract(of.z*13.),.25+.75*cim); rk=mix(vec3(1.75,1.5,1.05),vec3(1.25,1.3,.95),cim*of.w); hc=8.+step(.5,fract(of.w*17.)); }`,
    bitki(d) { const r = rng(21), o = [], R = (a, b) => a + (b - a) * r(), ko = (t, x, z, s) => o.push({ t, x, z, s, c: r() < 0.5 ? 0 : 1, d: r() * 6.283, k: R(-1, 1) }), y = {}, n = [0, 1, 0];
      for (let z = -860; z < 860; z += 7.5) for (let x = -860; x < 860; x += 7.5) { const px = x + R(-3.6, 3.6), pz = z + R(-3.6, 3.6), h = d.yuk(px, pz); if (h < 3) continue; d.yakin(px, pz, y); const u = Math.abs(y.yan); if (u < 7.5) continue; d.normal(px, pz, n); const kara = y.yan < 0, f = d.g.fbm(px * 0.009 + 4, pz * 0.009, 3), q = r(); if (n[1] < 0.72) continue;
        if (kara && u > 15 && n[1] > 0.8 && f > 0.02 && q < 0.3 + 1.1 * f) ko(f > 0.22 && r() < 0.12 ? 'fistik' : 'cam', px, pz, R(0.62, 1.2)); else if (kara && u > 12 && u < 120 && f < -0.12 && n[1] > 0.93 && q < 0.33) ko('zeytin', px, pz, R(0.75, 1.15)); else if (q > 0.56 && (u > 9.5)) ko('maki', px, pz, R(0.6, 1.5) * (kara ? 1 : 0.8)); }
      const { yol } = d; for (let i = 0; i < yol.n; i += 7) { if (d.g.n2(i * 0.012, 3.3) < -0.05) continue; const s = i % 2 ? 1 : -1, u = R(9, 13), x = yol.X[i] - yol.TZ[i] * u * s, z = yol.Z[i] + yol.TX[i] * u * s; if (s > 0 && yol.Y[i] > 12) continue; if (d.yuk(x, z) < 3) continue; ko(d.g.n2(i * 0.006, 9) > 0.1 ? 'selvi' : 'fistik', x, z, R(0.75, 1.1)); }
      return o; },
    korkuluk(d) { const { yol } = d; return (i, s) => s > 0 && yol.Y[i] > 8.5 && d.yuk(yol.X[i] - yol.TZ[i] * 16, yol.Z[i] + yol.TX[i] * 16) < yol.Y[i] - 1.6; },
    kaya(d) { const r = rng(77), o = [], R = (a, b) => a + (b - a) * r(), y = {}, { yol } = d; // kıyı boyunca kaya kümeleri, yamaçta tek tük
      for (let i = 0; i < yol.n; i += 3) { const yk = yol.Y[i] > 9, c = d.sahne.kiyi({ y: yol.Y[i], s: i * yol.ds }), k = d.g.n2(i * 0.03, 5); if (!yk && k < 0.15) continue; for (let q = 0; q < (yk ? 3 : 2); q++) { const u = c + R(yk ? -5 : -3, yk ? 9 : 7), x = yol.X[i] - yol.TZ[i] * u + R(-3, 3), z = yol.Z[i] + yol.TX[i] * u + R(-3, 3), h = d.yuk(x, z); if (h > 3.5 || h < -3) continue; o.push({ u: r() < 0.65 ? 'boulder' : 'yosun', i: (r() * 6) | 0, x, z, s: R(0.8, yk ? 3.2 : 1.9) * (r() < 0.1 ? 1.5 : 1), d: R(0, 6.28), bat: 0.3 }); } }
      for (let q = 0; q < 420; q++) { const i = (r() * yol.n) | 0, u = -R(8, 90), x = yol.X[i] - yol.TZ[i] * u, z = yol.Z[i] + yol.TX[i] * u; d.yakin(x, z, y); if (Math.abs(y.yan) < 7.5) continue; o.push({ u: 'boulder', i: 0, x, z, s: R(0.3, 1.5), d: R(0, 6.28), bat: 0.35 }); }
      for (let i = 60; i < yol.n; i += 150) { if (yol.Y[i] < 9) continue; const c = d.sahne.kiyi({ y: yol.Y[i], s: i * yol.ds }) + 16, x = yol.X[i] - yol.TZ[i] * c, z = yol.Z[i] + yol.TX[i] * c; o.push({ u: 'kiyi', i: 0, x, z, s: R(0.45, 0.7), d: R(0, 6.28), bat: -99, gec: 1 }); }
      return o; }, kayaRenk: { boulder: [1.25, 1.2, 1.1], yosun: [1.15, 1.1, 1.0], kiyi: [1.3, 1.22, 1.1] },
    gunes: { az: 248, el: 27 }, hava: { pus: 1, bulut: 0.34, sirrus: 0.55 },
    yol() { // ada çevresinde kapalı sahil yolu
      const o = [], M = 64;
      for (let i = 0; i < M; i++) { const a = -(i / M) * TAU, r = 480 * (1 + 0.18 * Math.sin(2 * a + 0.8) + 0.12 * Math.sin(3 * a + 2.4) + 0.085 * Math.sin(5 * a + 0.5) + 0.05 * Math.sin(8 * a) + 0.022 * Math.sin(13 * a + 1)), y = 4.2 + 25 * yum(0.15, 0.95, 0.5 + 0.5 * Math.sin(2 * a - 1.2 + 0.7 * Math.sin(a))) + 3 * yum(0, 1, 0.5 + 0.5 * Math.sin(5 * a)); o.push([r * Math.cos(a) * 1.12, y, r * Math.sin(a)]); }
      return o;
    },
    kiyi(o, g) { const u = yum(6, 20, o.y); return kar(54, 21, u) + 9 * Math.sin(o.s * 0.021) + 5 * Math.sin(o.s * 0.057 + 1); },
    arazi(x, z, o, g) {
      const d = -o.yan; // deniz gidiş yönünün sağında (+yan)
      if (o.yan > 0) { // deniz tarafı
        const c = this.kiyi(o), n1 = g.fbm(x * 0.035, z * 0.035, 4), t = o.yan / (c + n1 * 9), u = yum(6, 18, o.y);
        const kum = t < 1 ? o.y * Math.pow(1 - t, 1.35) + (t > 0.35 ? 0 : n1 * 0.5) : -(t - 1) * c * 0.075;
        const ucurum = t < 1 ? o.y * (1 - yum(0.3, 1.02, t + n1 * 0.12)) + g.sirt(x * 0.06, z * 0.06, 4) * 5 * yum(0.2, 0.5, t) * (1 - t) : -(t - 1) * c * 0.35;
        return Math.max(-38, kar(kum, ucurum, u) - (t > 2 ? (t - 2) * 6 : 0));
      }
      const tepe = 128 * (1 - Math.exp(-Math.max(0, d - 10) / 190)), s = g.sirt(x * 0.0042 + 3, z * 0.0042, 5);
      return kar(o.y - 0.4, 16, yum(40, 190, d)) + tepe * (0.25 + 1.0 * s) + g.fbm(x * 0.02, z * 0.02, 5) * 7 * yum(6, 50, d) + g.fbm(x * 0.11, z * 0.11, 3) * 1.1 * yum(4, 20, d);
    },
    sev: (o, f) => (o.yan > 0 ? 9 : kis(Math.abs(f) * 0.8, 6, 26)),
  },
  {
    id: 'orman', ad: 'Orman içi', tohum: 19, gen: 6.2, omuz: 1.1, basla: 80, sis: [0.0011, 0.012], ruzgar: 0.7, poz: 1.15, huzme: 0.05, sicak: 0.5, sesOrtam: 'orman', yapi: ormanYapi, otKok: [0.1, 0.075, 0.045],
    asfalt: { kenar: 7, kenarOl: 2.4, kenarK: '.8', yaprak: 0.05, koyu: '.86' },
    // katmanlar: 6 kuru yaprak 7 çamurlu yaprak 1 orman toprağı 8 yosunlu kaya 9 kaya
    zeminGLSL: `
      float g1=nk.b, g2=nk.a; vec3 ck,nk2; kat(6,w.xz,2.3,c1,n1); c1*=vec3(.86,.8,.68); kat(1,w.xz,2.6,ck,nk2); ck*=vec3(.5,.6,.34); float ye=smoothstep(.42,.6,g1*.7+g2*.3+(nk2.b-n1.b)*.25); zc=mix(c1,ck,ye); vec3 nn=mix(n1,nk2,ye); zh=mix(n1.b,nk2.b,ye); zn=vec3(nn.x-.5,0.,.5-nn.y)*1.7;
      float yo=smoothstep(.62,.74,g1*.45+g2*.6+(zh-.5)*.15); if(yo>.01){ vec3 cy,ny; kat(8,w.xz,2.1,cy,ny); cy*=vec3(.8,.95,.6); zc=mix(zc,cy,yo*.85); zn=mix(zn,vec3(ny.x-.5,0.,.5-ny.y)*1.5,yo); zh=mix(zh,ny.b,yo); }
      float kaya=smoothstep(.2,.33,egim+(g2-.5)*.12-(zh-.5)*.1); if(kaya>.01){ vec3 cy,ny; yan(8,w,gn,3.6,cy,ny); zc=mix(zc,cy*.95,kaya); zn=mix(zn,vec3(ny.x-.5,ny.y-.5,ny.x-.5)*1.6,kaya); zA=mix(1.,.45+.75*ny.b,kaya); }
      float ke=(1.-smoothstep(.3,2.4,yd-4.1-(zh-.5)*1.4-g2*1.6)); if(ke>.01){ kat(7,w.xz,2.4,c1,n1); zc=mix(zc,c1*.8,ke); zn=mix(zn,vec3(n1.x-.5,0.,.5-n1.y)*1.5,ke); zh=mix(zh,n1.b,ke); }
      zc=mix(zc*.9,vec3(.022,.036,.013),smoothstep(22.,31.,yd)*.72); zA*=mix(.55,1.,smoothstep(0.,.55,zh));`,
    otGLSL: `float sn=nk.b*.6+nk.a*.4; if(yd>4.3+1.2*nk.a&&egim<.36){ float eg=smoothstep(.32,.5,sn)*step(fract(of.z*13.),.7), ci=(1.-smoothstep(5.5,9.,yd))*step(.35,fract(of.z*7.)); if(eg>.2){ bo=mix(.45,.85,of.w)*eg; rk=mix(vec3(.75,.95,.5),vec3(.95,1.05,.55),of.w); hc=10.+step(.5,fract(of.w*17.)); } else if(ci>.1){ bo=.34*ci+.08; rk=vec3(.62,.86,.42); hc=8.+step(.5,fract(of.w*17.)); } }`,
    bitki(d) { const r = rng(33), o = [], R = (a, b) => a + (b - a) * r(), y = {}, n = [0, 1, 0], A = 5.8, ko = (t, x, z, s) => o.push({ t, x, z, s, c: r() < 0.5 ? 0 : 1, d: r() * 6.283, k: R(-1, 1) });
      for (let z = -870; z < 870; z += A) for (let x = -870; x < 870; x += A) { const px = x + R(-2.6, 2.6), pz = z + R(-2.6, 2.6); d.yakin(px, pz, y); const u = Math.abs(y.yan), q = r(); if (u < 5) continue; if (u > 95 && q > (u > 220 ? 0.2 : 0.42)) continue; d.normal(px, pz, n); if (n[1] < 0.7) continue; const f = d.g.fbm(px * 0.007 + 8, pz * 0.007, 3), a = d.g.fbm(px * 0.02 - 5, pz * 0.02, 3), p = r();
        if (u < 95 && a > 0.24) { if (p < 0.2) ko('maki', px, pz, R(0.7, 1.3)); else if (p < 0.5) ko('egrelti', px, pz, R(0.9, 1.6)); continue; }
        if (p < 0.13 && u < 95) ko('egrelti', px, pz, R(0.9, 1.7)); else if (p < 0.2 && u < 95) ko('maki', px, pz, R(0.6, 1.2)); else ko(u > 6.5 && f > 0.1 ? 'goknar' : p < 0.55 ? 'kestane' : p < 0.9 || u < 7 ? 'mese' : 'goknar', px, pz, R(0.6, 1.2) * (u < 9 ? 0.85 : 1)); }
      const { yol } = d; for (let i = 0; i < yol.n; i++) for (const s of [-1, 1]) { if (r() > 0.5) continue; const u = R(d.yari + 1.5, d.yari + 3.8) * s; ko('egrelti', yol.X[i] - yol.TZ[i] * u, yol.Z[i] + yol.TX[i] * u, R(0.7, 1.35)); }
      return o; },
    kaya(d) { const r = rng(5), o = [], R = (a, b) => a + (b - a) * r(), y = {}, { yol } = d; for (let q = 0; q < 760; q++) { const i = (r() * yol.n) | 0, u = R(6, 60) * (r() < 0.5 ? -1 : 1), x = yol.X[i] - yol.TZ[i] * u, z = yol.Z[i] + yol.TX[i] * u; d.yakin(x, z, y); if (Math.abs(y.yan) < 6) continue; o.push({ u: r() < 0.8 ? 'yosun' : 'boulder', i: (r() * 6) | 0, x, z, s: R(0.5, 1.9) * (r() < 0.12 ? 1.8 : 1), d: R(0, 6.28), bat: 0.3 }); } return o; }, kayaRenk: { boulder: [0.8, 0.85, 0.7], yosun: [0.95, 1.05, 0.8] },
    gunes: { az: 128, el: 41 }, hava: { pus: 1.5, bulut: 0.42, sirrus: 0.4, tohum: 5 }, taban(x, z, g) { return 46 + 46 * g.fbm(x * 0.0021 + 2, z * 0.0021 + 7, 3); },
    yol(g) { const o = [], M = 60; for (let i = 0; i < M; i++) { const a = -(i / M) * TAU, r = 430 * (1 + 0.2 * Math.sin(2 * a + 2) + 0.13 * Math.sin(3 * a + 0.4) + 0.1 * Math.sin(5 * a + 1.5) + 0.075 * Math.sin(8 * a + 0.6) + 0.035 * Math.sin(13 * a)), x = r * Math.cos(a), z = r * Math.sin(a) * 1.15; o.push([x, this.taban(x, z, g), z]); } const y = o.map((p) => p[1]); for (let k = 0; k < 3; k++) o.forEach((p, i) => { p[1] = (o[(i + M - 1) % M][1] + 2 * p[1] + o[(i + 1) % M][1]) / 4; }); return o; },
    arazi(x, z, o, g) { const d = Math.abs(o.yan), rr = Math.hypot(x, z), yn = g.n2(o.s * 0.011 + 4, o.yan > 0 ? 3 : 9); return kar(o.y - 0.25 + 2.6 * yn * yum(5, 14, d), this.taban(x, z, g), yum(14, 130, d)) + g.fbm(x * 0.03, z * 0.03, 4) * 4.2 * yum(7, 30, d) + g.fbm(x * 0.13, z * 0.13, 3) * 0.7 * yum(5, 12, d) + 110 * yum(560, 900, rr) ** 1.4; },
    sev: () => 7,
  },
  {
    id: 'koy', ad: 'İtalyan dağ köyü', tohum: 23, gen: 6.2, omuz: 0.5, basla: 60, sis: [0.00017, 0.0016], ruzgar: 0.8, poz: 0.72, sicak: 1, sesOrtam: 'koy', dikme: false, yapi: koyYapi, otKok: [0.17, 0.135, 0.075],
    hazirla(yol) { const b = (p) => { let e = 1e18, k = 0; for (let i = 0; i < yol.n; i++) { const d = (yol.X[i] - p[0]) ** 2 + (yol.Z[i] - p[2]) ** 2; if (d < e) { e = d; k = i; } } return k * yol.ds; }; this.K = [b(this.uc[0]), b(this.uc[1])]; this.meydan = (this.K[0] + this.K[1]) / 2; },
    koyde(s, p = 16) { const [a, b] = this.K; return yum(a - p, a + p * 0.4, s) * yum(b + p, b - p * 0.4, s); },
    duz(s, yn, ciz) { const [a, b] = this.K; if (s < a - 2 || s > b + 2) return 0; return yn > 0 && Math.abs(s - this.meydan) < 19.5 ? 34 : ciz ? 6.6 : 14; },
    duvarVar(s, yn, d) { const [a, b] = this.K; if (s > a - 3 && s < b + 3) return 0; const i = d.yol.m(Math.round(s / d.yol.ds)), q = d.yol, f = (u) => this.taban(q.X[i] - q.TZ[i] * u * yn, q.Z[i] + q.TX[i] * u * yn, d.g) - q.Y[i]; const v = f(26); if (v > 4.5) return 2; const e = (u) => d.yuk(q.X[i] - q.TZ[i] * u * yn, q.Z[i] + q.TX[i] * u * yn) - q.Y[i]; return Math.min(e(13), e(18)) < -1.7 ? 1 : 0; },
    asfalt() { const [a, b] = this.K; return { kenar: 5, kenarOl: 2, kenarK: '.8', tas: [a - 1, b + 1] }; },
    // katmanlar: 1 çimen 2 kuru toprak 3 kireçtaşı 5 çakıl 9 kaya
    zeminGLSL: `
      float g1=nk.b, g2=nk.a; vec3 ck,nk2; kat(1,w.xz,2.4,c1,n1); c1*=vec3(.5,.66,.34); kat(2,w.xz,3.1,ck,nk2); ck*=vec3(.7,.74,.5); float cim=smoothstep(.3,.52,g1*.75+g2*.25+(n1.b-nk2.b)*.22); zc=mix(ck,c1,cim); vec3 nn=mix(nk2,n1,cim); zh=mix(nk2.b,n1.b,cim); zn=vec3(nn.x-.5,0.,.5-nn.y)*1.5;
      float uz=smoothstep(26.,31.,yd); vec3 tar=mix(vec3(.105,.125,.035),vec3(.19,.16,.06),smoothstep(.4,.6,g1)); zc=mix(zc,zc*.55+tar*.5*(.6+.8*zh),uz);
      float kaya=smoothstep(.19,.32,egim+(g2-.5)*.12-(zh-.5)*.1); if(kaya>.01){ vec3 cy,ny; yan(9,w,gn,5.5,cy,ny); cy=mix(cy,vec3(zl(cy)),.4)*vec3(1.05,1.,.9); zc=mix(zc,cy,kaya); zn=mix(zn,vec3(ny.x-.5,ny.y-.5,ny.x-.5)*1.7,kaya); zA=mix(1.,.45+.75*ny.b,kaya); }
      float ke=(1.-smoothstep(.3,2.2,yd-3.7-(zh-.5)*1.2-g2*1.3)); if(ke>.01){ kat(5,w.xz,2.,c1,n1); zc=mix(zc,c1*.78,ke); zn=mix(zn,vec3(n1.x-.5,0.,.5-n1.y)*1.3,ke); zh=mix(zh,n1.b,ke); }
      zA*=mix(.68,1.,smoothstep(0.,.5,zh));`,
    otGLSL: `float sn=nk.b*.75+nk.a*.25; if(yd>4.4+1.1*nk.a&&egim<.3){ float cim=smoothstep(.3,.55,sn); bo=mix(.3,.56,cim)*step(fract(of.z*13.),.35+.6*cim); rk=mix(vec3(1.35,1.3,.8),vec3(.95,1.2,.65),cim*of.w); hc=8.+step(.5,fract(of.w*17.)); }`,
    bitki(d) { const r = rng(61), o = [], R = (a, b) => a + (b - a) * r(), y = {}, n = [0, 1, 0], ko = (t, x, z, s, e) => o.push({ t, x, z, s, c: r() < 0.5 ? 0 : 1, d: r() * 6.283, k: R(-1, 1), ...e }), { yol } = d, [K0, K1] = this.K;
      // bağlar: vadi yamacında sıra sıra
      const bag = []; for (let q = 0; q < 60 && bag.length < 7; q++) { const i = (r() * yol.n) | 0, yn = r() < 0.7 ? -1 : 1, u = yn * R(48, 85), x = yol.X[i] - yol.TZ[i] * u, z = yol.Z[i] + yol.TX[i] * u; if (this.koyde(i * yol.ds, 60) > 0.02 || bag.some((b) => Math.hypot(b.x - x, b.z - z) < 95)) continue; d.normal(x, z, n); if (n[1] < 0.95) continue; bag.push({ x, z, a: Math.atan2(n[2], n[0]) + 1.5708, w: R(24, 34), h: R(24, 36) }); }
      const icte = (x, z, p) => bag.some((b) => { const c = Math.cos(b.a), s = Math.sin(b.a), u = (x - b.x) * c + (z - b.z) * s, v = -(x - b.x) * s + (z - b.z) * c; return Math.abs(u) < b.w + p && Math.abs(v) < b.h + p; });
      for (const b of bag) { const c = Math.cos(b.a), s = Math.sin(b.a); for (let v = -b.h; v < b.h; v += 2.7) for (let u = -b.w; u < b.w; u += 1.25) { const x = b.x + u * c - v * s, z = b.z + u * s + v * c; d.yakin(x, z, y); if (Math.abs(y.yan) < 8) continue; ko('asma', x, z, R(0.85, 1.1), { d: b.a + R(-0.2, 0.2) }); } }
      for (let z = -870; z < 870; z += 8.5) for (let x = -870; x < 870; x += 8.5) { const px = x + R(-4, 4), pz = z + R(-4, 4); d.yakin(px, pz, y); const u = Math.abs(y.yan), kv = this.koyde(y.s, 10); if (u < 7 || (kv > 0.01 && u < 62) || icte(px, pz, 4)) continue; d.normal(px, pz, n); if (n[1] < 0.72) continue; const f = d.g.fbm(px * 0.008 + 14, pz * 0.008, 3), a = d.g.fbm(px * 0.012 - 9, pz * 0.012 + 4, 3), q = r();
        if (f > 0.1 && u > 13) { if (q < 0.75) ko(r() < 0.55 ? 'mese' : r() < 0.6 ? 'kestane' : 'cam', px, pz, R(0.55, 1)); } else if (a > 0.08 && u > 9 && n[1] > 0.9) { if (q < 0.5) ko('zeytin', px, pz, R(0.75, 1.2)); } else if (q < 0.11) ko('maki', px, pz, R(0.6, 1.5)); else if (q < 0.125 && u > 11) ko(r() < 0.5 ? 'selvi' : 'mese', px, pz, R(0.7, 1.05)); }
      for (let i = 0; i < yol.n; i += 5) { const s = i * yol.ds; if (this.koyde(s, 8) > 0.01 || d.g.n2(i * 0.011, 7.3) < 0.02) continue; for (const yn of [-1, 1]) { if (this.duvarVar(s, yn, d) === 2) continue; const u = yn * 8.2; ko('selvi', yol.X[i] - yol.TZ[i] * u, yol.Z[i] + yol.TX[i] * u, R(0.8, 1.05)); } }
      for (const [ds, u] of [[-15, 25.5], [16, 25]]) { const i = yol.m(Math.round((this.meydan + ds) / yol.ds)); ko('fistik', yol.X[i] - yol.TZ[i] * u, yol.Z[i] + yol.TX[i] * u, 0.8); }
      for (let q = 0; q < 150; q++) { const s = R(K0, K1), i = yol.m(Math.round(s / yol.ds)), yn = r() < 0.5 ? 1 : -1, u = yn * R(19, 58), x = yol.X[i] - yol.TZ[i] * u, z = yol.Z[i] + yol.TX[i] * u; if (yn > 0 && Math.abs(s - this.meydan) < 30) continue; let bos = true; d.engeller.sorgu(x, z, (e) => { if (e.a) { const dx = x - e.x, dz = z - e.z; if (Math.abs(dx * e.c + dz * e.s) < e.a + 1.6 && Math.abs(-dx * e.s + dz * e.c) < e.b + 1.6) bos = false; } }); if (bos) ko(['selvi', 'zeytin', 'maki', 'maki', 'mese'][(r() * 5) | 0], x, z, R(0.6, 0.95)); }
      for (const [x, yy, z, s] of this.saksi ?? []) ko('maki', x, z, s, { yz: yy }); return o; },
    kaya(d) { const r = rng(9), o = [], R = (a, b) => a + (b - a) * r(), y = {}, { yol } = d; for (let q = 0; q < 420; q++) { const i = (r() * yol.n) | 0, u = R(7.5, 70) * (r() < 0.5 ? -1 : 1); if (this.koyde(i * yol.ds) > 0.01) continue; const x = yol.X[i] - yol.TZ[i] * u, z = yol.Z[i] + yol.TX[i] * u; d.yakin(x, z, y); if (Math.abs(y.yan) < 7.5) continue; o.push({ u: r() < 0.5 ? 'boulder' : 'yosun', i: (r() * 6) | 0, x, z, s: R(0.35, 1.5) * (r() < 0.08 ? 1.8 : 1), d: R(0, 6.28), bat: 0.35 }); } return o; }, kayaRenk: { boulder: [1.1, 1.08, 1], yosun: [1.05, 1.05, 0.95] },
    gunes: { az: 205, el: 33 }, hava: { pus: 1.25, bulut: 0.38, sirrus: 0.5, tohum: 9 },
    nok(t) { const a = -t * TAU, k = yum(0.36, 0.44, t) * yum(0.62, 0.54, t), w = 1 - k, r = 400 * (1 + 0.1 * Math.sin(2 * a + 0.7) * w + 0.07 * Math.sin(3 * a + 2.2) * w + w * (0.085 * Math.sin(7 * a + 0.8) + 0.075 * Math.sin(11 * a + 0.4)) + 0.02 * Math.sin(9 * a) * k); return [r * Math.cos(a), 24 + 74 * (yum(0.08, 0.42, t) - yum(0.56, 0.93, t)), r * Math.sin(a) * 1.08]; },
    yol() { const o = [], M = 66, P = Array.from({ length: M + 1 }, (_, i) => this.nok(i / M)), u = [0]; for (let i = 1; i <= M; i++) u.push(u[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); const at = (t) => { const q = t * M, i = q | 0; return kar(u[i], u[i + 1], q - i); }, a0 = at(0.03), a1 = at(0.42), b0 = at(0.565), b1 = at(0.96); for (let i = 0; i < M; i++) { P[i][1] = 24 + 74 * (yum(a0, a1, u[i]) - yum(b0, b1, u[i])); o.push(P[i]); } this.uc = [this.nok(0.432), this.nok(0.552)]; this.pr = P.map((p) => (p[1] - 24) / 74); return o; },
    taban(x, z, g) { const zz = z / 1.08, rr = Math.hypot(x, zz), q = ((((-Math.atan2(zz, x) / TAU) % 1) + 1) % 1) * 66, i = Math.min(65, q | 0), h = kar(this.pr[i], this.pr[i + 1], q - i), dg = yum(700, 5200, rr); return 20 + h * (74 * yum(90, 392, rr) + 46 * yum(395, 620, rr)) * (1 - 0.75 * yum(640, 1500, rr)) + 10 * yum(400, 560, rr) + g.fbm(x * 0.0042 + 3, z * 0.0042, 4) * 15 * yum(0, 500, rr) + (rr > 650 ? yum(650, 1900, rr) * 120 * (0.45 + g.fbm(x * 0.0011 + 5, z * 0.0011, 4)) + dg * 1500 * g.sirt(x * 0.00021 + 2, z * 0.00021 + 6, 6) ** 1.6 : 0); },
    arazi(x, z, o, g) { const d = Math.abs(o.yan), T0 = this.taban(x, z, g), v = this.koyde(o.s, 26); let a = kar(o.y - 0.2, T0, yum(5, 58, d)) + g.fbm(x * 0.05, z * 0.05, 4) * 2.2 * yum(9, 30, d);
      if (v < 1) { const f = T0 - o.y; if (d < 90) { const k = yum(3.5, 7, f) * yum(6, 7.6, d); a += k * 2.2 * (1 - yum(14, 60, d)); } }
      if (v > 0) { const m = o.yan > 0 ? yum(27, 19, Math.abs(o.s - this.meydan)) : 0, p = o.yan > 0 ? o.y - 0.32 + (5.2 * yum(16.5, 18.5, d) + 5.4 * yum(33, 35.5, d)) * (1 - m) + 7 * m * yum(57, 62, d) : o.y - 0.32 - 8.5 * yum(15.5, 27, d) - 7 * yum(41, 58, d); a = kar(a, kar(p, T0, yum(58, 130, d)), v); }
      return a; },
    sev(o) { return this.koyde(o.s, 26) > 0.5 ? 2 : 3; },
  },
  kazaSahne,
];
