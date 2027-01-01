// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { DashboardCompact, DashboardGridLabels, DashboardItem } from '@noix-dev/brix-core';

export interface DashboardGridProps<T extends DashboardItem> {
    /**
     * The widgets and their places. The caller owns it and takes the new layout back. Ids are
     * unique within a grid; nothing checks it.
     */
    modelValue: T[];
    /** The number of columns. */
    columns?: number;
    /** A row's height, in px. */
    rowHeight?: number;
    /** Edit mode: the guides, the strips and the handles. */
    editing?: boolean;
    /**
     * Where a widget's edit strip sits: `'above'` takes 36px of the widget's height (52px at the
     * touch size), `'over'` lies over its first 32px and prints the widget's `label`, so a
     * widget one row high keeps its content.
     */
    strip?: 'above' | 'over';
    /** Names the grid for a screen reader in edit mode. */
    label: string;
    /** The width of the grid below which it is drawn in one column; `false` never. */
    collapseBelow?: 'sm' | 'md' | 'lg' | false;
    /**
     * `'vertical'` closes the gaps between the widgets: each one rises until it touches the top or
     * a widget above it, at rest, while one is carried and after a drop. Off when not given:
     * nothing moves up, and a gap stays until a widget is put in it.
     */
    compact?: DashboardCompact;
    /** Wording laid over the family's labels key by key. */
    labels?: Partial<DashboardGridLabels>;
    class?: string;
}
