import * as T from 'three';
// Stüdyo ışığı: açık gri oda, tavanda geniş ışık kutusu, yanlarda şeritler, boyada kontrast için koyu paneller.
export function studioEnv(renderer) {
  const s = new T.Scene();
  const box = (c, i, sx, sy, sz, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, y > 6 ? 0 : 1, 0); s.add(m); return m; };
  const dome = new T.Mesh(new T.SphereGeometry(40, 48, 32), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float y=p.y; float f=smoothstep(-.02,-.35,y); float c=mix(.62,.2,smoothstep(.0,.75,y)); gl_FragColor=vec4(vec3(mix(c,.6,f)),1.); }' }));
  s.add(dome);
  box('#ffffff', 7, 9, 13, 0.1, 1.5, 13, 0);
  box('#ffffff', 3.2, 16, 3, 0.1, -15, 6.5, 6);
  box('#fff6ea', 4, 5, 9, 0.1, 15, 7, 9);
  box('#eaf2ff', 2.4, 14, 2.4, 0.1, 4, 5, -17);
  box('#ffffff', 0.03, 18, 5, 0.1, -17, 1.6, -4);
  box('#ffffff', 0.03, 18, 4, 0.1, 17, 1.4, -5);
  const p = new T.PMREMGenerator(renderer), rt = p.fromScene(s, 0.004, 0.1, 100, { size: 512 });
  p.dispose(); return rt.texture;
}
