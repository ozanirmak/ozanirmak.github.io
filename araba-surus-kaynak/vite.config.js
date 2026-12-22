import { defineConfig } from 'vite'; import fs from 'fs'; import path from 'path';
// Arabalar vitrinle ortak: aynı depoda ../araba-kaynak, geliştirirken VITRIN ile verilir
const V = path.resolve(process.env.VITRIN || '../araba-kaynak');
export default defineConfig({ base: './', define: { MODEL: JSON.stringify(process.env.MODEL || '../araba/models/'), PAKET: JSON.stringify(!!process.env.PAKET), SURUM: JSON.stringify(JSON.parse(fs.readFileSync('package.json')).version) },
  resolve: { alias: [{ find: '@vitrin', replacement: V + '/src' }, { find: /^three$/, replacement: path.resolve('node_modules/three/build/three.module.js') }, { find: /^three\/addons\//, replacement: path.resolve('node_modules/three/examples/jsm') + '/' }] }, optimizeDeps: { exclude: ['three'] }, server: { fs: { strict: false } },
  plugins: [{ name: 'vitrin-model', configureServer(s) { s.middlewares.use((q, r, n) => { const u = decodeURIComponent(q.url.split('?')[0]); if (!u.startsWith('/_model/')) return n(); const f = V + '/public/models/' + path.basename(u); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', f.endsWith('json') ? 'application/json' : 'application/octet-stream'); fs.createReadStream(f).pipe(r); }); } }],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });
