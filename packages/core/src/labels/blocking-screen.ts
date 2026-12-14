// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const blockingScreen = {
    blockingRetry: 'Try now',
    blockingRetryIn: 'Trying again in {seconds} s',
    blockingReconnecting: 'Reconnecting…',
    blockingConnected: 'Connected',
} satisfies Partial<UiLabels>;

/**
 * The labels named for the blocking screen family, with their English defaults. The family draws
 * none of them itself: the caller passes them as its action, its countdown and its `announce`.
 */
export const BLOCKING_SCREEN_LABELS = Object.freeze(blockingScreen);

/** The blocking screen family's labels. */
export type BlockingScreenLabels = typeof BLOCKING_SCREEN_LABELS;
