// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const panelStack = {
    panelStackLabel: 'Open panels',
    panelStackMinimise: 'Minimise {title}',
    panelStackEnlarge: 'Enlarge {title}',
    panelStackShrink: 'Shrink {title}',
    panelStackClose: 'Close {title}',
    panelStackMore: 'More panels: {count}',
    panelStackFolded: '{title} minimised to make room',
} satisfies Partial<UiLabels>;

/** The labels the panel stack reads, with their English defaults. */
export const PANEL_STACK_LABELS = Object.freeze(panelStack);

/** The panel stack's labels. */
export type PanelStackLabels = typeof PANEL_STACK_LABELS;
