// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { tableActions } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const contextMenu = {
    tableActions,
} satisfies Partial<UiLabels>;

/** The labels the context menu family reads, with their English defaults. */
export const CONTEXT_MENU_LABELS = Object.freeze(contextMenu);

/** The context menu family's labels. */
export type ContextMenuLabels = typeof CONTEXT_MENU_LABELS;
