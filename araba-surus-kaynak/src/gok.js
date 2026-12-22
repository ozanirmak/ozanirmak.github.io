// Gökyüzü: tek seferlik ışın yürüyüşüyle atmosfer + hacimli bulut, yüksek aralıklı küp haritaya yazılır. Yansıma ve ortam ışığı da buradan gelir.
import * as T from 'three';
import { G } from './ortak.js';
const RB = [5.8e-6, 13.5e-6, 33.1e-6], OZ = [0.65e-6, 1.88e-6, 0.085e-6], RE = 6360e3, RA = 6440e3;
const frag = `precision highp float; precision highp int; varying vec2 vU; uniform mat3 uYuz; uniform vec3 uGun, uYer; uniform float uPus, uBulut, uSir, uTohum; uniform int uAdim; uniform vec2 uKay;
const float RE=6360e3, RA=6440e3; const vec3 RB=vec3(5.8e-6,13.5e-6,33.1e-6), OZ=vec3(.65e-6,1.88e-6,.085e-6); const float PI=3.14159265;
float ust(vec3 o,vec3 d,float R){ float b=dot(o,d), c=dot(o,o)-R*R, h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
float alt(vec3 o,vec3 d,float R){ float b=dot(o,d), c=dot(o,o)-R*R, h=b*b-c; return h<0.?-1.:-b-sqrt(h); }
vec3 yog(float h){ return vec3(exp(-h/8000.), exp(-h/1250.), max(0.,1.-abs(h-25000.)/15000.)); }
vec3 sonum(vec3 o){ return exp(-(RB*o.x + 4.4e-6*uPus*o.y*1.1 + OZ*o.z)); }
vec3 gunIsik(vec3 p){ float L=ust(p,uGun,RA); vec3 s=vec3(0.); for(int i=0;i<10;i++){ float a=float(i)/10.,b=float(i+1)/10.; a*=a;b*=b; s+=yog(length(p+uGun*L*(a+b)*.5)-RE)*L*(b-a);} return alt(p,uGun,RE-200.)>0.?vec3(0.):sonum(s); }
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p,int o){ float s=0.,a=.5; for(int i=0;i<8;i++){ if(i>=o)break; s+=a*vn(p); p=mat3(0.,1.6,1.2,-1.6,.72,-.96,-1.2,-.96,1.28)*p*1.01+3.1; a*=.5; } return s; }
const float B0=1350., B1=3300.;
float bulut(vec3 p,bool ince){ float h=(length(p)-RE-B0)/(B1-B0); if(h<0.||h>1.)return 0.; vec3 q=vec3(p.x,p.y-RE,p.z)/1000.+uTohum; float yer=fbm(vec3(q.xz*.09,2.),3); float kap=smoothstep(.62-uBulut*.42,.86-uBulut*.3,yer); if(kap<=0.)return 0.;
  float s=fbm(q*vec3(.62,.75,.62),4); float bi=smoothstep(0.,.1,h)*smoothstep(1.,.18+.6*kap,h); float d=s*1.05-(1.-kap*bi)*.86; if(d<=0.)return 0.; if(ince){ float e=fbm(q*3.6,5); d-=(1.-e)*.3*(1.-.6*d); } return clamp(d*3.4,0.,1.)*mix(.6,1.,h); }
float hg(float c,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5)); }
void main(){ vec3 d=normalize(uYuz*vec3((vU+uKay)*2.-1.,-1.)); vec3 o=vec3(0.,RE+30.,0.); float c=dot(d,uGun);
  vec3 dd=normalize(vec3(d.x,max(d.y,.0008),d.z)); float L=ust(o,dd,RA); vec3 od=vec3(0.),R=vec3(0.),M=vec3(0.),MS=vec3(0.); const int N=28;
  for(int i=0;i<N;i++){ float a=float(i)/float(N),b=float(i+1)/float(N); a*=a*a;b*=b*b; float ds=L*(b-a); vec3 p=o+dd*L*(a+b)*.5; vec3 y=yog(length(p)-RE)*ds; vec3 T=sonum(od+y*.5); od+=y; vec3 g=gunIsik(p); R+=T*g*y.x; M+=T*g*y.y; MS+=T*(g*.75+.25*gunIsik(vec3(0.,RE+9000.,0.)))*(RB*y.x+4.e-6*uPus*y.y); }
  float pr=3./(16.*PI)*(1.+c*c), pm=mix(hg(c,.76),hg(c,.45),.35)+.15*hg(c,.92); vec3 gk=RB*R*pr + 4.e-6*uPus*M*pm + MS*.085; vec3 Tv=sonum(od);
  // ince yüksek bulut (sirrus)
  if(dd.y>.01){ float t=ust(o,dd,RE+8500.); vec3 p=(o+dd*t)/1000.; vec2 q=p.xz*mat2(.8,.6,-.6,.8); float w=fbm(vec3(q*vec2(.05,.22)+vec2(fbm(vec3(q*.11,uTohum),3)*2.6,0.),uTohum*2.),6), k=smoothstep(.47,.86,w+.2*uSir-.05)*smoothstep(.3,.62,fbm(vec3(q*.028,uTohum+9.),3)+.12*uSir); k*=smoothstep(.01,.16,dd.y)*uSir; vec3 gI=gunIsik(o+dd*t); gk=mix(gk, gI*(.055+.5*hg(c,.72)*.6)+gk*.55, k*.8); }
  // kümülüs
  if(uBulut>.01&&dd.y>.004){ float a=ust(o,dd,RE+B0), b=ust(o,dd,RE+B1); b=min(b,a+16000.); int n=uAdim; float ds=(b-a)/float(n), t=a+ds*h31(vec3(gl_FragCoord.xy,1.7)), Tr=1.; vec3 S=vec3(0.); float mes=0.,mw=0.;
    vec3 gI=gunIsik(o+vec3(0.,2500.,0.)), or=vec3(.075,.105,.155)*mix(.5,1.,smoothstep(0.,.5,uGun.y))*1.2;
    for(int i=0;i<200;i++){ if(i>=n||Tr<.01)break; vec3 p=o+dd*t; float y=bulut(p,true); if(y>.002){ float g=0.,s=60.; vec3 q=p; for(int j=0;j<5;j++){ q+=uGun*s; g+=bulut(q,j<2)*s; s*=1.9; } float h=(length(p)-RE-B0)/(B1-B0);
        float bz=.045*g; float gun=0.,A=1.; for(int k=0;k<3;k++){ gun+=A*exp(-bz*pow(.42,float(k)))*mix(hg(c,.6*pow(.6,float(k))),hg(c,-.2),.3); A*=.52; } gun*=mix(1.,1.-exp(-y*9.),.4);
        vec3 I=gI*gun*1.75 + or*mix(.45,1.,h); float e=exp(-y*ds*.045); S+=Tr*(1.-e)*I; mes+=Tr*(1.-e)*t; mw+=Tr*(1.-e); Tr*=e; } t+=ds; }
    if(mw>0.){ mes/=mw; float hv=1.-exp(-mes/26000.*(.7+.3*uPus)); S=mix(S,gk*(1.-Tr),hv); gk=gk*Tr+S; } }
  if(d.y<0.){ vec3 gI=gunIsik(o); vec3 yr=uYer*(gI*max(uGun.y,0.)/PI+vec3(.05,.065,.085)); gk=mix(gk*.9,yr,(1.-smoothstep(-.09,0.,d.y))); }
  gl_FragColor=vec4(max(gk,0.)*20.,1.); }`;
export function gunRengi(yon, pus) { const s = [0, 0, 0], p0 = RE + 30, L = -p0 * yon.y + Math.sqrt(p0 * p0 * yon.y * yon.y - p0 * p0 + RA * RA); for (let i = 0; i < 40; i++) { const a = (i / 40) ** 2, b = ((i + 1) / 40) ** 2, t = (L * (a + b)) / 2, h = Math.hypot(yon.x * t, p0 + yon.y * t, yon.z * t) - RE, ds = L * (b - a); s[0] += Math.exp(-h / 8000) * ds; s[1] += Math.exp(-h / 1250) * ds; s[2] += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds; } return new T.Color(...[0, 1, 2].map((i) => Math.exp(-(RB[i] * s[0] + 4.84e-6 * pus * s[1] + OZ[i] * s[2])))); }
export const GUN = 20; // güneş ışınımı ölçeği
export async function gokKur(re, sahne, S, adim, bekle = () => new Promise(requestAnimationFrame)) {
  const { az, el } = sahne.gunes, a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, yon = new T.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)), h = sahne.hava;
  const rt = new T.WebGLCubeRenderTarget(S, { type: T.HalfFloatType, generateMipmaps: false, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); rt.texture.isRenderTargetTexture = true;
  const m = new T.ShaderMaterial({ uniforms: { uYuz: { value: new T.Matrix3() }, uGun: { value: yon }, uYer: { value: new T.Color(sahne.yerRenk ?? '#1c3440') }, uPus: { value: h.pus }, uBulut: { value: h.bulut }, uSir: { value: h.sirrus }, uTohum: { value: h.tohum ?? 3.7 }, uAdim: { value: adim }, uKay: { value: new T.Vector2() } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: frag, depthTest: false, depthWrite: false });
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), m), sc = new T.Scene(), cam = new T.Camera(); q.frustumCulled = false; sc.add(q);
  // küp yüz eksenleri (WebGL düzeni): yön = M * (x, y, -1)
  const Y = [[[0, 0, -1], [0, -1, 0], [-1, 0, 0]], [[0, 0, 1], [0, -1, 0], [1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, -1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, -1]], [[-1, 0, 0], [0, -1, 0], [0, 0, 1]]];
  const parca = S > 300 ? 4 : 1; for (let f = 0; f < 6; f++) { const [x, y, z] = Y[f]; m.uniforms.uYuz.value.set(x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]); for (let k = 0; k < parca; k++) { rt.scissorTest = true; rt.scissor.set(0, (k * S) / parca, S, S / parca); rt.viewport.set(0, 0, S, S); const ac = re.autoClear; re.autoClear = false; re.setRenderTarget(rt, f); re.render(sc, cam); re.setRenderTarget(null); re.autoClear = ac; if (bekle && k % 2) await bekle(); } }
  rt.texture.generateMipmaps = true; rt.scissorTest = false; { const gl = re.getContext(), tp = re.properties.get(rt.texture).__webglTexture; gl.bindTexture(gl.TEXTURE_CUBE_MAP, tp); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); re.state.unbindTexture?.(); re.resetState(); }
  const renk = gunRengi(yon, h.pus); G.uGok.value = rt.texture; G.uGun.value.copy(yon); G.uGunRenk.value.copy(renk);
  const pm = new T.PMREMGenerator(re), env = pm.fromCubemap(rt.texture).texture; m.dispose();
  const kub = new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthFunc: T.LessEqualDepth, uniforms: { uGok: G.uGok, uGun: G.uGun, uGunRenk: G.uGunRenk }, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }',
    fragmentShader: 'varying vec3 d; uniform samplerCube uGok; uniform vec3 uGun,uGunRenk; void main(){ vec3 r=normalize(d); vec3 c=textureLod(uGok,r,0.).rgb; float a=dot(r,uGun); float s=smoothstep(.999955,.999978,a); float ort=1.-smoothstep(.0,.9,0.); c+=uGunRenk*(s*600.+pow(max(a,0.),3500.)*1.6)*smoothstep(-.01,.005,r.y)*ort; gl_FragColor=vec4(min(c,vec3(900.)),1.); }' }));
  kub.frustumCulled = false; kub.renderOrder = 900; return { yon, renk, env, kub, rt, at() { rt.dispose(); env.dispose(); kub.material.dispose(); pm.dispose(); } };
}
