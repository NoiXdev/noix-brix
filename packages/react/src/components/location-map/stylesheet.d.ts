/**
 * The map library's stylesheet, as a module with nothing in it, so that the family's side-effect
 * import of it (`import 'leaflet/dist/leaflet.css'`) resolves under a consumer's own type check.
 *
 * TypeScript 6 turns `noUncheckedSideEffectImports` on by default, and with it a side-effect
 * import that names no module or declaration is an error (TS2882). The package ships its source,
 * so a consumer's `tsc` (or `vue-tsc`) checks this family's import under the consumer's options,
 * and an application without a bundler's `*.css` declaration fails on it. This file names the one
 * stylesheet and nothing else: a `*.css` pattern would loosen the consumer's own imports too.
 *
 * It is a script, not a module, because a `declare module` inside a module is an augmentation,
 * which TypeScript refuses for a name it cannot resolve. The door's `index.ts` brings it into the
 * consumer's program with a reference, since a `.d.ts` in a dependency is read only when named.
 */
declare module 'leaflet/dist/leaflet.css' {}
