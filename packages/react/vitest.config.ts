import { defineConfig } from 'vitest/config';

// The suites need a DOM to render into. Vite's own transform compiles the `.tsx` files with
// the automatic JSX runtime read from the tsconfig, so no React plugin is involved.
//
// There is deliberately no `resolve.alias`: an alias here would let an absolute internal
// import pass the tests and still break for anyone who installs the package. Internal
// imports are relative, and `src/portability.test.ts` holds them to it.
export default defineConfig({
    test: {
        environment: 'jsdom',
        globals: false,
        // A case's first import compiles what it reaches, and on a loaded two-core runner that
        // alone has taken longer than the default five seconds (measured on the hosted runner).
        testTimeout: 30_000,
        include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'examples/**/*.test.tsx'],
    },
});
