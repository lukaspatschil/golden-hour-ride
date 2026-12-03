import { defineConfig } from '@playwright/test';

// TARGET picks what the same tests run against: legacy (today's index.html), live (the published site). build comes with Vite in M3.
const TARGET = process.env.TARGET ?? 'legacy';
export const LIVE_URL = 'https://golden-hour-ride.space.fast';
// SwiftShader renders this scene at under 1 frame a second (43 s to the first frame), so on a Mac the tests use its GPU through Metal.
const GL_ARGS = process.platform === 'darwin'
  ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
  : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'];
// The tests serve this checkout on a port of their own and never reuse a running server: a dev server left on 8791
// (README) from another checkout would otherwise be tested in place of the files deploy.sh is about to publish.
const PORT = 8792;
const baseURL = TARGET === 'live' ? LIVE_URL : `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  retries: 1,
  reporter: [['list']],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{
    name: 'gate',
    use: { browserName: 'chromium', launchOptions: { args: GL_ARGS } },
  }],
  webServer: TARGET === 'live' ? undefined : { command: `python3 -m http.server ${PORT}`, url: baseURL, reuseExistingServer: false, stderr: 'ignore' },
});
