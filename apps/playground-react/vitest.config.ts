import { defineConfig } from 'vitest/config';

/**
 * Deliberately not `vite.config.ts`, as in the Vue playground: the Tailwind plugin has no
 * business in a test run, and the dev server's fixed port would make two runs fight over it.
 * No `resolve.alias` either; internal imports are relative.
 */
export default defineConfig({
    esbuild: { jsx: 'automatic' },
    test: {
        environment: 'jsdom',
        globals: false,
        include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    },
});
