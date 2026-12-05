import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

/**
 * Deliberately not `vite.config.ts`: the Tailwind plugin has no business in a test run,
 * and the dev server's fixed port would make two runs fight over it. The Vue plugin is
 * needed because the route table loads single-file components.
 */
export default defineConfig({
    plugins: [vue()],
    test: { environment: 'jsdom', globals: false, include: ['src/**/*.test.ts'] },
});
