import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

// The components are single-file components, so the suites need the Vue plugin to
// compile them and a DOM to mount them into.
//
// There is deliberately no `resolve.alias` for `@`: an alias here would let an absolute
// internal import pass the tests and still break for anyone who installs the package,
// which is the failure this package was extracted to avoid. Internal imports are
// relative, and `src/portability.test.ts` holds them to it.
export default defineConfig({
    plugins: [vue()],
    test: {
        environment: 'jsdom',
        globals: false,
        include: ['src/**/*.test.ts', 'examples/**/*.test.ts'],
    },
});
