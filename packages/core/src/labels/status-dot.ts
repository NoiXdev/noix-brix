// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const statusDot = {
    statusDotSuccess: 'reachable',
    statusDotWarning: 'slow',
    statusDotDanger: 'down',
    statusDotNeutral: 'unknown',
    statusDotInfo: 'active',
} satisfies Partial<UiLabels>;

/** The labels the status dot family reads, with their English defaults. */
export const STATUS_DOT_LABELS = Object.freeze(statusDot);

/** The status dot family's labels. */
export type StatusDotLabels = typeof STATUS_DOT_LABELS;
