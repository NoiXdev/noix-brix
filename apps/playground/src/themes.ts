/**
 * The themes this application ships, in the order the picker shows them.
 *
 * Every name here is imported by `src/styles.css`. A name offered without that import
 * would render a swatch, be applied to the document, and change nothing — so the two
 * lists have to agree, and nothing automated says so yet.
 *
 * One list rather than two, because it is read twice for different reasons: the picker
 * offers it, and `initAppearance` in `main.ts` holds the remembered name to it, so that a
 * stale or hand-edited `brix.theme` falls back to a theme that exists instead of putting
 * `data-brix-theme="banana"` on the document and unbinding all 71 roles.
 */
export const themes = ['kingfisher', 'graphite', 'noix', 'klubkern'];

/** The theme a visitor with nothing stored lands on: the brand-free reference palette. */
export const fallbackTheme = 'graphite';
