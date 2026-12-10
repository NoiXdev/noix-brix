import js from '@eslint/js';
import pluginVue from 'eslint-plugin-vue';
import prettierSkip from 'eslint-config-prettier';
import pluginReact from 'eslint-plugin-react';
import pluginReactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Flat config for the whole repository: JS + TS + Vue SFCs, formatting left to Prettier. */
export default tseslint.config(
    {
        ignores: [
            '**/dist/**',
            '**/coverage/**',
            '**/.turbo/**',
            // Fixtures for the confidentiality check: files that exist to be *scanned*,
            // not run. Their contents are deliberately degenerate (a bare expression, an
            // unused binding) and the suite asserts the exact line a forbidden word sits
            // on, so neither a lint fix nor a formatter may touch them.
            'scripts/fixtures/**',
        ],
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    ...pluginVue.configs['flat/recommended'],
    {
        // Every SFC's script block is TypeScript, wherever the file sits.
        files: ['**/*.vue'],
        languageOptions: { parserOptions: { parser: tseslint.parser } },
    },
    {
        // `vue/require-default-prop` predates type-based `defineProps`. Measured before
        // being turned off: set back to `warn`, it reports exactly five props, and the
        // rule sees every `withDefaults` default perfectly well — `Badge.tone`,
        // `Card.size` and `AppearancePicker.layout` are not among them. The five are
        // `class` on `Badge`, `Button` and `Card`, plus `variant` and `size` on `Button`,
        // and for all five `undefined` IS the value:
        //
        //   - `class` is a merge input. `cn` drops undefined, while a default of `''`
        //     would add an empty string to every class list.
        //   - `Button`'s `variant`/`size` take their default from the `cva`
        //     `defaultVariants` in `components/button/index.ts`. A prop default would
        //     duplicate that single source of truth and start writing
        //     `data-variant="default"` onto every button that never asked for a variant.
        //
        // So the rule has nothing left to protect here, and the only way to satisfy it is
        // to make reviewed components worse. Off, rather than five warnings nobody is
        // allowed to fix: `pnpm lint` is held to zero warnings, and a warning that must
        // not be acted on teaches the next person to ignore the whole list. Re-enable it
        // only after re-running that measurement — if it ever reports a sixth prop, the
        // case above has stopped covering the list.
        files: ['**/*.vue'],
        rules: { 'vue/require-default-prop': 'off' },
    },
    {
        // The repository's own tooling: the confidentiality check, the component-test
        // check and their suites. The root `lint` script names `scripts` and the root
        // `*.mjs` configs explicitly, because `pnpm -r` only ever reaches inside the
        // workspaces — so without that, five files were outside every lint run: the
        // script that gates every commit for confidentiality, its suite, and the three
        // root configs (`eslint`, `prettier`, `commitlint`).
        //
        // Plain Node ES modules: no TypeScript, no bundler, no `vite/client` types. The
        // globals are declared one by one rather than through a `globals` package, which
        // would be a dependency for six names.
        files: ['scripts/**/*.mjs', '*.mjs'],
        languageOptions: {
            globals: {
                console: 'readonly',
                process: 'readonly',
                URL: 'readonly',
                TextEncoder: 'readonly',
                TextDecoder: 'readonly',
                structuredClone: 'readonly',
            },
        },
    },
    {
        // The source trees of the workspaces, which is the scope the source application
        // gives this same exemption (one `src/**/*.vue` block per package and app). The
        // usage examples are type-checked by vue-tsc too (packages/vue/tsconfig.json
        // includes them), so they take the same exemption.
        files: ['packages/*/src/**/*.vue', 'packages/vue/examples/**/*.vue', 'apps/*/src/**/*.vue'],
        rules: {
            // typescript-eslint's recommended set turns `no-undef` off for `.ts` files,
            // because the compiler resolves every identifier for real while the rule only
            // guesses from a declared environment. A `<script setup lang="ts">` block is
            // the same TypeScript, checked by the same `vue-tsc` run — but it is not a
            // `.ts` file, so that override misses it, and the first component to touch
            // `document` or `HTMLElement` is reported for globals this config never
            // declared.
            'no-undef': 'off',
            // The exemption above is only sound while something else really does resolve
            // those identifiers. A `<script>` block without `lang="ts"` is checked by
            // nothing — `vue-tsc` leaves it alone — so it must not exist here.
            'vue/block-lang': ['error', { script: { lang: 'ts' } }],
        },
    },
    {
        // The component primitives are single-word on purpose — `Button`, `Card`,
        // `Badge`, `Input` are the names a consuming application imports, and that
        // export contract is fixed. The rule guards against collisions with HTML
        // elements in an application's own components, which is a different question
        // from what a design system is allowed to call its primitives.
        //
        // The usage examples are named after the family they show, `button.vue`, for the
        // same reason: the file name is the family's directory name and nothing else.
        files: ['packages/vue/src/components/**/*.vue', 'packages/vue/examples/**/*.vue'],
        rules: { 'vue/multi-word-component-names': 'off' },
    },
    {
        // `v-html` on `Prose` is that family's documented way in for stored HTML: the content
        // falls through to the container, which renders nothing of its own over it, and the
        // family's suite pins it. The two files that show it hold a fixed string, so the XSS
        // warning has nothing to say there; everywhere else both rules stay as they are.
        files: ['packages/vue/examples/prose.vue', 'apps/playground/src/views/ProseView.vue'],
        rules: {
            'vue/no-v-text-v-html-on-component': ['error', { allow: ['Prose'] }],
            'vue/no-v-html': 'off',
        },
    },
    {
        // A suite declares the throwaway components it needs to mount — a parent that
        // provides labels, a host that renders two pickers — and they belong beside the
        // test that mounts them, not in files of their own. The rule is about a component
        // library's structure, which a suite is not part of.
        files: ['**/*.test.ts'],
        rules: { 'vue/one-component-per-file': 'off' },
    },
    {
        // The React package and its playground: JSX with the automatic runtime (no `React`
        // import in scope), and the rules of hooks. Scoped, so the Vue half is untouched.
        files: ['packages/react/**/*.{ts,tsx}', 'apps/playground-react/**/*.{ts,tsx}'],
        plugins: { react: pluginReact },
        settings: { react: { version: '19' } },
        // Both presets' rules in ONE object: spreading the two preset objects would let the
        // second `rules` key replace the first and leave the recommended set unenforced.
        rules: {
            ...pluginReact.configs.flat.recommended.rules,
            ...pluginReact.configs.flat['jsx-runtime'].rules,
        },
        languageOptions: pluginReact.configs.flat.recommended.languageOptions,
    },
    {
        files: ['packages/react/**/*.{ts,tsx}', 'apps/playground-react/**/*.{ts,tsx}'],
        plugins: { 'react-hooks': pluginReactHooks },
        rules: {
            ...pluginReactHooks.configs.recommended.rules,
            // TypeScript checks prop types; the runtime `prop-types` rule has nothing to add.
            'react/prop-types': 'off',
        },
    },
    prettierSkip,
);
