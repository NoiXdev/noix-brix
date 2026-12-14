// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const buildStamp = {
    buildStampTitle: 'Build {version}',
    buildStampDev: 'Development build, not a release',
} satisfies Partial<UiLabels>;

/** The labels the build stamp family reads, with their English defaults. */
export const BUILD_STAMP_LABELS = Object.freeze(buildStamp);

/** The build stamp family's labels. */
export type BuildStampLabels = typeof BUILD_STAMP_LABELS;
