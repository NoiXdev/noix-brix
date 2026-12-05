import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

/**
 * The React reference's twin of `apps/playground/vite.config.ts`, and for the same reasons:
 * Tailwind runs as a Vite plugin, which is what the token package's peer dependency expects,
 * and `src/styles.css` holds the three imports in one file (CLAUDE.md, invariant 8).
 *
 * No React plugin. Vite's own transform compiles the `.tsx` files with the automatic JSX
 * runtime, as `packages/react`'s suites already do; what a plugin would add is Fast Refresh
 * in the dev server, which is a convenience and a dependency tree, not something a reading of
 * this application depends on. An edit reloads the page instead.
 *
 * The servers bind every interface and keep a fixed port, as the Vue playground's do, on the
 * port beside it so both can run at once: the two are compared side by side.
 */
export default defineConfig({
    plugins: [tailwindcss()],
    esbuild: { jsx: 'automatic' },
    server: { host: true, port: 5180, strictPort: true },
    preview: { host: true, port: 5180, strictPort: true },
});
