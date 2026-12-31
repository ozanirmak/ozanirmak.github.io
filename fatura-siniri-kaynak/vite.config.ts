import { defineConfig } from 'vite';
import { cpSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { simge } from './src/ortak/bicim.ts';

const surum = JSON.parse(readFileSync('package.json', 'utf8')).version;
export default defineConfig(({ mode }) => {
  const android = mode === 'android', outDir = android ? 'dist-android' : 'dist';
  return {
    base: android ? '/' : '/fatura-siniri/',
    define: { __SURUM__: JSON.stringify(surum) },
    build: { outDir, emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, rolldownOptions: { input: android ? ['uygulama/index.html'] : ['index.html', 'uygulama/index.html'] } },
    plugins: [{
      name: 'fatura-siniri',
      transformIndexHtml: (h: string) => h.replace(/<!--simge:(\w+)-->/g, (_, a: string) => simge[a as keyof typeof simge]),
      closeBundle() {
        if (android) { renameSync(`${outDir}/uygulama/index.html`, `${outDir}/index.html`); rmSync(`${outDir}/uygulama`, { recursive: true }); }
        else cpSync('data', `${outDir}/data`, { recursive: true, filter: s => !s.includes('ham') });
      },
    }],
  };
});
