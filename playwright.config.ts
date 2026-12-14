import { defineConfig } from '@playwright/test';

// SwiftShader renders this scene at under 1 frame a second (43 s to the first frame), so on a Mac the tests use its GPU through Metal.
const GL_ARGS = process.platform === 'darwin'
  ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
  : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'];
// The tests serve this checkout on a port of their own and never reuse a running server: a dev server left on 8791
// (README) from another checkout would otherwise be tested in place of this one.
// The server builds first, so the tests always see the code as it is now.
const PORT = 8792, OFFLINE_PORT = 8793;
// TARGET=live runs the tests against a deployed site at LIVE_URL (deploy/deploy.sh) and starts no server.
const LIVE = process.env['TARGET'] === 'live';
if (LIVE && !process.env['LIVE_URL']) throw new Error('TARGET=live needs LIVE_URL');
const baseURL = LIVE ? process.env['LIVE_URL']! : `http://localhost:${PORT}`;
// `gate` builds against a fake Supabase address that e2e/fixtures/fake-supabase.ts answers (environment variables beat any
// .env.local). `net` (npm run verify:net, NET=1) builds with .env.e2e, the CLI's local Supabase.
const NET = !!process.env['NET'];
const FAKE = { VITE_SUPABASE_URL: 'http://fake-supabase.invalid', VITE_SUPABASE_ANON_KEY: 'gate-anon-key' };
const NET_ONLY = /(auth|multiplayer)\.spec\.ts$/;
// pictures for reviews and pixel diffs: need a reference folder or the photo cache, so never in the gate
const SHOTS_ONLY = /(pixels|zz-shots|zz-time|ref-shots)\.spec\.ts$/;

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  retries: 1,
  reporter: [['list']],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'gate', testIgnore: [NET_ONLY, SHOTS_ONLY], use: { browserName: 'chromium', launchOptions: { args: GL_ARGS } } },
    { name: 'net', testMatch: NET_ONLY, use: { browserName: 'chromium', launchOptions: { args: GL_ARGS } } },
    { name: 'shots', testMatch: SHOTS_ONLY, retries: 0, use: { browserName: 'chromium', launchOptions: { args: GL_ARGS } } },
  ],
  // test builds go to their own folders: build/ is only ever `npm run build` with the real settings
  webServer: LIVE ? [] : [
    { command: `npx vite build --logLevel error --outDir build-e2e${NET ? ' --mode e2e' : ''} && npx vite preview --outDir build-e2e --port ${PORT} --strictPort`,
      env: NET ? {} : FAKE, url: baseURL, timeout: 120_000, reuseExistingServer: false, stderr: 'ignore' },
    // CUJ 1: a build with no Supabase settings at all (offline.spec.ts)
    ...(NET ? [] : [{ command: `npx vite build --logLevel error --outDir build-e2e-offline && npx vite preview --outDir build-e2e-offline --port ${OFFLINE_PORT} --strictPort --bypass-lock`,
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' }, url: `http://localhost:${OFFLINE_PORT}`, timeout: 120_000, reuseExistingServer: false, stderr: 'ignore' as const }]),
  ],
});
