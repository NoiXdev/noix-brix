// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ActiveFilter } from './types';
import type { BreakpointName } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface FilterBarProps {
    /** The landmark's name, "Filter jobs". */
    label: string;
    /** Below this breakpoint the bar folds behind a "Filter" button. */
    foldBelow?: BreakpointName;
    /** How many filters are on, drawn on the folded bar's button. */
    activeCount?: number;
    /** The width of the search slot on a wide bar, any CSS length; never wider than the row. */
    searchWidth?: string;
    class?: HTMLAttributes['class'];
}

export interface ActiveFiltersProps {
    /** The filters that are on, in the order they are drawn. */
    filters: ActiveFilter[];
    class?: HTMLAttributes['class'];
}

export interface ResultCountProps {
    /** How many results are shown. */
    shown: number;
    /** How many there are without the filters. */
    total: number;
    /** What is counted, "jobs". */
    noun?: string;
    /** The whole text in place of "{shown} of {total} {noun}". */
    label?: string;
    class?: HTMLAttributes['class'];
}
