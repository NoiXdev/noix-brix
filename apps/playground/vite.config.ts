import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

/**
 * Tailwind runs as a Vite plugin here, which is what the token package's peer dependency
 * expects: `src/styles.css` imports `@noix-dev/brix-tokens` (which imports Tailwind itself)
 * and `@noix-dev/brix-vue/styles.css` (which points Tailwind's scanner at the component package).
 *
 * The dev and preview servers bind every interface, not just the loopback, because the
 * playground is reviewed from another machine on the network. The port is fixed so the
 * URL handed out stays the URL that answers; without `strictPort` Vite would quietly move
 * to the next free one.
 */
export default defineConfig({
    plugins: [vue(), tailwindcss()],
    server: { host: true, port: 5179, strictPort: true },
    preview: { host: true, port: 5179, strictPort: true },
});
