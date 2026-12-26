// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { DashboardGridLabels, DashboardItem } from '@noix-dev/brix-core';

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
    /** Names the grid for a screen reader in edit mode. */
    label: string;
    /** The width of the grid below which it is drawn in one column; `false` never. */
    collapseBelow?: 'sm' | 'md' | 'lg' | false;
    /** Wording laid over the family's labels key by key. */
    labels?: Partial<DashboardGridLabels>;
    class?: string;
}
