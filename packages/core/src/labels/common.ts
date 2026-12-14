// Type-only on purpose: a family module imports this one, and its module graph must not reach the
// module that holds the whole table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const common = {
    dismiss: 'Dismiss notice',
    cancel: 'Cancel',
} satisfies Partial<UiLabels>;

/**
 * The labels several families read, with their English defaults. Each such family spreads this
 * group into its own constant; the group is not exported from the barrel.
 */
export const COMMON_LABELS = Object.freeze(common);
