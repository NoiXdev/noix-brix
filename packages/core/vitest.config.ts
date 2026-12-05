import { defineConfig } from 'vitest/config';

// The code under test writes to `document.documentElement` and reads
// `localStorage`, so it needs a DOM.
export default defineConfig({
    test: { environment: 'jsdom', globals: false, include: ['src/**/*.test.ts'] },
});
