// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { dismiss } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const updateNotice = {
    dismiss,
    updateTitle: 'New version available',
    updateText: 'Reload to use it.',
    updateReload: 'Reload',
} satisfies Partial<UiLabels>;

/** The labels the update notice family reads, with their English defaults. */
export const UPDATE_NOTICE_LABELS = Object.freeze(updateNotice);

/** The update notice family's labels. */
export type UpdateNoticeLabels = typeof UPDATE_NOTICE_LABELS;
