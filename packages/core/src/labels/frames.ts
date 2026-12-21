// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { close } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const frames = {
    frameListDetailEmptyTitle: 'Nothing selected',
    frameListDetailEmptyText: 'Choose an item from the list to see it here.',
    frameListDetailSkip: 'Skip to the details',
    frameListDetailResize: 'Resize the list',
    frameListDetailDetails: 'Details',
    frameInspectorResize: 'Resize the panel',
    close,
} satisfies Partial<UiLabels>;

/** The labels the frames family reads, with their English defaults. */
export const FRAMES_LABELS = Object.freeze(frames);

/** The frames family's labels. */
export type FramesLabels = typeof FRAMES_LABELS;
