import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'nogit'; } })();

export default defineConfig({
  publicDir: 'public',
  // Vite writes only to build/. dist/ belongs to deploy.sh and keeps its .git and .spacefast between publishes.
  build: { outDir: 'build', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 800 },   // three.js alone is ~600 kB; splitting comes with the modules in M4   // es2022: main.ts uses top-level await
  define: { __BUILD_ID__: JSON.stringify(`${commit}-${new Date().toISOString()}`) },
  server: { port: 8791 },
  preview: { port: 8791 },
});
