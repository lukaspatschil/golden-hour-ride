import { execSync } from 'node:child_process';
import { cpSync, createReadStream, existsSync, statSync } from 'node:fs';
import { join, normalize, resolve } from 'node:path';
import { defineConfig, type Plugin, type Connect } from 'vite';

const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'nogit'; } })();

// Your worlds (upstream plan 26): the sandboxed world frame imports three from /vendor/three/, never a CDN. The frame has an
// opaque origin, so its module scripts are fetched in CORS mode and need Access-Control-Allow-Origin (deploy/Caddyfile does the same).
const THREE_DIR = resolve('node_modules/three');
const vendorFile = (url: string): string | null => {
  const rel = normalize(url.split('?')[0]!.replace(/^\/vendor\/three\//, '')).replace(/^(\.\.[/\\])+/, '');
  const file = rel === 'three.module.js' ? join(THREE_DIR, 'build/three.module.js') : rel.startsWith('jsm/') && !rel.startsWith('jsm/libs/') ? join(THREE_DIR, 'examples', rel) : null;
  return file && file.startsWith(THREE_DIR) && existsSync(file) && statSync(file).isFile() ? file : null;
};
const cors: Connect.NextHandleFunction = (req, res, next) => { if (req.url?.startsWith('/vendor/')) res.setHeader('Access-Control-Allow-Origin', '*'); next(); };
const vendorThree = (): Plugin => {
  let outDir = 'build';
  return {
    name: 'vendor-three',
    configResolved: c => { outDir = c.build.outDir; },
    configureServer: s => {
      s.middlewares.use(cors);
      s.middlewares.use('/vendor/three/', (req, res, next) => {
        const f = vendorFile('/vendor/three/' + (req.url ?? '').replace(/^\//, ''));
        if (!f) return next();
        res.setHeader('Content-Type', 'text/javascript'); createReadStream(f).pipe(res);
      });
    },
    configurePreviewServer: s => { s.middlewares.use(cors); },
    closeBundle: () => {
      cpSync(join(THREE_DIR, 'build/three.module.js'), join(outDir, 'vendor/three/three.module.js'));
      cpSync(join(THREE_DIR, 'examples/jsm'), join(outDir, 'vendor/three/jsm'), { recursive: true, filter: src => !src.startsWith(join(THREE_DIR, 'examples/jsm/libs')) });
    },
  };
};

export default defineConfig({
  publicDir: 'public',
  build: { outDir: 'build', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 800, rollupOptions: { input: { main: 'index.html', kit: 'world-kit/index.html' } } },   // three.js alone is ~600 kB; splitting comes with the modules in M4   // es2022: main.ts uses top-level await
  define: { __BUILD_ID__: JSON.stringify(`${commit}-${new Date().toISOString()}`) },
  plugins: [vendorThree()],
  // the phone shifter's relay, started with `npm run remote`
  server: { port: 8791, proxy: { '/api/remote': 'http://localhost:8790' } },
  preview: { port: 8791 },
});
