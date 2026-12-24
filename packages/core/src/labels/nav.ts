// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const nav = {
    navMenu: 'Menu',
    navMenuWaiting: '{count} waiting',
    navCloseMenu: 'Close menu',
    navTabBarMore: 'More',
} satisfies Partial<UiLabels>;

/** The labels the navigation family reads, with their English defaults. */
export const NAV_LABELS = Object.freeze(nav);

/** The navigation family's labels. */
export type NavLabels = typeof NAV_LABELS;
