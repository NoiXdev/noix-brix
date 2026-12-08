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
        include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'examples/**/*.test.tsx'],
    },
});
