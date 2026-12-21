import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Alan derinliği: altın açı sarmalıyla tek geçiş bulanıklık. Zemin rengi en sonda eklenir, böylece arka plan tam #e5e5e5 kalır.
export class DofRenderer {
  constructor(renderer, bg) {
    this.r = renderer;
    this.rt = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType) });
    this.u = { tC: { value: this.rt.texture }, tD: { value: this.rt.depthTexture }, res: { value: new T.Vector2() }, near: { value: 1 }, far: { value: 100 },
      on: { value: true }, focus: { value: 25 }, range: { value: 0.2 }, debug: { value: false }, maxBlur: { value: 8 }, spread: { value: 1.5 }, samples: { value: 20 }, bg: { value: new T.Color(bg).convertLinearToSRGB() }, px: { value: 1 } };
    this.quad = new FullScreenQuad(new T.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `
varying vec2 v; uniform sampler2D tC,tD; uniform vec2 res; uniform float near,far,focus,range,maxBlur,spread,px; uniform int samples; uniform bool on,debug; uniform vec3 bg;
float dist(vec2 p){ float z=texture2D(tD,p).x; return near*far/(far-z*(far-near)); }
float coc(float d){ return clamp((abs(d-focus)-range)/(spread*1.6),0.,1.)*maxBlur*px; }
vec3 aces(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec4 c=texture2D(tC,v); float d=dist(v);
  if(on){ float n0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; float me=coc(d), tot=1.; vec4 sum=c; float R=maxBlur*px;
    for(int i=0;i<samples;i++){ float f=(float(i)+.5)/float(samples), r=sqrt(f)*R, a=float(i)*2.39996+n0; vec2 p=v+vec2(cos(a),sin(a))*r/res; float dd=dist(p), k=coc(dd); if(dd>d) k=min(k,me*1.0); float w=smoothstep(r-1.,r+1.,k); sum+=mix(c,texture2D(tC,p),w); tot+=1.; }
    c=sum/tot; }
  vec3 rgb=c.a>1e-4?aces(c.rgb/c.a):vec3(0.);
  rgb=mix(rgb*12.92,1.055*pow(max(rgb,1e-5),vec3(1./2.4))-.055,step(.0031308,rgb));
  vec3 o=mix(bg,rgb,clamp(c.a,0.,1.));
  if(debug){ float k=coc(d)/max(maxBlur*px,.001); o=mix(o,mix(vec3(.1,.8,.4),vec3(.9,.2,.2),k),.6*step(d,far*.98)); }
  o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor=vec4(o,1.);
}` }));
  }
  setSize(w, h, dpr) { this.rt.setSize(w * dpr, h * dpr); this.u.res.value.set(w * dpr, h * dpr); this.u.px.value = dpr; }
  render(scene, cam) {
    this.u.near.value = cam.near; this.u.far.value = cam.far;
    this.r.setRenderTarget(this.rt); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(scene, cam);
    this.r.setRenderTarget(null); this.quad.render(this.r);
  }
}
