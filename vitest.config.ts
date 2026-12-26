import { defineConfig } from 'vitest/config';

// The pure modules (no three, no DOM, no network) from the design doc's module tree. Each needs 90 % line coverage.
const PURE = ['src/core/**/*.ts', 'src/course/**/*.ts', 'src/devices/parse/**/*.ts', 'src/devices/connection.ts', 'src/export/**/*.ts',
  'src/storage/keys.ts', 'src/net/peers.ts', 'src/net/join.ts', 'src/ui/title-logic.ts', 'src/ui/minimap-math.ts', 'src/ui/journey-map-math.ts', 'src/diag/**/*.ts', 'src/voice/words.ts', 'src/ui/quotes.ts'];

export default defineConfig({
  test: {
    environment: 'node',          // storage tests set happy-dom and fake-indexeddb per file
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts', 'remote/**/*.test.ts'],
    coverage: { provider: 'v8', include: PURE, exclude: ['**/*.test.ts'], thresholds: { lines: 90, perFile: true } },
  },
});
