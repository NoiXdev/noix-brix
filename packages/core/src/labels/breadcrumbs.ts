// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const breadcrumbs = {
    breadcrumbsLabel: 'Breadcrumb',
    breadcrumbsMore: 'More levels: {count}',
} satisfies Partial<UiLabels>;

/** The labels the breadcrumbs family reads, with their English defaults. */
export const BREADCRUMBS_LABELS = Object.freeze(breadcrumbs);

/** The breadcrumbs family's labels. */
export type BreadcrumbsLabels = typeof BREADCRUMBS_LABELS;
