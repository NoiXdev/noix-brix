// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const userMenu = {
    menuLinkNewTab: 'opens in a new tab',
} satisfies Partial<UiLabels>;

/** The labels the user menu family reads, with their English defaults. */
export const USER_MENU_LABELS = Object.freeze(userMenu);

/** The user menu family's labels. */
export type UserMenuLabels = typeof USER_MENU_LABELS;
