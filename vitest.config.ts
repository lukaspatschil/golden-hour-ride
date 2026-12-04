import { defineConfig } from 'vitest/config';

// The pure modules (no three, no DOM, no network) from the design doc's module tree. Each needs 90 % line coverage.
const PURE = ['src/core/**', 'src/course/**', 'src/devices/parse/**', 'src/devices/connection.ts', 'src/export/**',
  'src/storage/keys.ts', 'src/net/peers.ts', 'src/net/join.ts', 'src/ui/title-logic.ts', 'src/ui/minimap-math.ts', 'src/diag/**'];

export default defineConfig({
  test: {
    environment: 'node',          // storage tests set happy-dom and fake-indexeddb per file
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,        // M3 has no unit tests yet; they come with the modules in M4
    coverage: { provider: 'v8', include: PURE, thresholds: { lines: 90 } },
  },
});
