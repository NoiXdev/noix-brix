// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const sectionNav = {
    sectionNavLabel: 'On this page',
    sectionNavCurrent: 'On this page: {section}',
} satisfies Partial<UiLabels>;

/** The labels the section navigation family reads, with their English defaults. */
export const SECTION_NAV_LABELS = Object.freeze(sectionNav);

/** The section navigation family's labels. */
export type SectionNavLabels = typeof SECTION_NAV_LABELS;
